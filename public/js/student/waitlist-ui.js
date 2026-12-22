// =====================================================================
// ⏳ LIVE FIRESTORE WAITLIST CONTROLLER (90s CLAIM SWAP + 12m AUTO-CLEAR)
// FILE: public/js/student/waitlist-ui.js
// =====================================================================
import { db } from "../firebase-config.js";
import {
    collection,
    doc,
    onSnapshot,
    query,
    where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { PASS_SETTINGS } from "../../settings.js";
import { swapExpiredWaitlistClaim } from "../modules/pass-engine/pe-mutations.js";
import {
    toMillisSafe,
    mountWaitlistPanel,
    renderWaitingMode,
    renderClaimMode
} from "./waitlist-view.js";

/**
 * Renders and drives the live Firestore waitlist screen for a queued pass.
 *
 * @param {string} passId - Firestore document ID of the student's waitlisted pass
 * @param {string} destination - Friendly destination name (exact match to `destination` field)
 * @param {Object} callbacks - { onClaim, onCancel, onAutoCleared, onRemoteApproved, onRemoteRejected }
 */
export function renderWaitlistScreen(passId, destination, callbacks = {}) {
    const {
        onClaim = () => {},
        onCancel = () => {},
        onAutoCleared = () => {},
        onRemoteApproved = () => {},
        onRemoteRejected = () => {}
    } = callbacks;

    const claimTimeoutSec = PASS_SETTINGS.waitlistClaimTimeoutSeconds || 90;
    const autoClearMin = PASS_SETTINGS.waitlistAutoClearMinutes || 12;
    const autoClearMs = autoClearMin * 60 * 1000;

    const els = mountWaitlistPanel(destination, autoClearMin);

    let isDisposed = false;
    let currentStatus = "waitlist";
    let joinedAtMs = Date.now();
    let promotedAtMs = null;
    let lastKnownPosition = 1;
    let waitingBehindCount = 0;
    let claimWindowExpiredNoSwap = false;
    let isSwapping = false;

    let unsubPassDoc = null;
    let unsubQueue = null;
    let tickerInterval = null;

    const cleanup = () => {
        if (isDisposed) return;
        isDisposed = true;
        if (typeof unsubPassDoc === "function") unsubPassDoc();
        if (typeof unsubQueue === "function") unsubQueue();
        if (tickerInterval) clearInterval(tickerInterval);
        els.panel?.remove();
    };

    // Attempts the 90-second swap with Waitlist #1 (never cancels the student)
    const triggerTimeoutSwap = async () => {
        if (isDisposed || isSwapping || currentStatus !== "pending_student") return;
        isSwapping = true;
        try {
            const result = await swapExpiredWaitlistClaim(passId, destination);
            if (!result.swapped && result.reason === "no_one_waiting") {
                claimWindowExpiredNoSwap = true;
                renderClaimMode(els, destination, 0);
            }
        } finally {
            isSwapping = false;
        }
    };

    // 1-Second Ticker: Drives BOTH the 90s Claim Swap AND 12m Auto-Clear
    tickerInterval = setInterval(() => {
        if (isDisposed) return;
        const now = Date.now();

        if (now - joinedAtMs >= autoClearMs) {
            const wasHoldingSpot = currentStatus === "pending_student";
            cleanup();
            onAutoCleared(wasHoldingSpot);
            return;
        }

        if (currentStatus === "pending_student") {
            const remainingSec = claimTimeoutSec - ((now - (promotedAtMs || now)) / 1000);
            if (remainingSec > 0) {
                claimWindowExpiredNoSwap = false;
                renderClaimMode(els, destination, remainingSec);
            } else if (!claimWindowExpiredNoSwap) {
                renderClaimMode(els, destination, 0);
                triggerTimeoutSwap();
            }
        }
    }, 1000);

    // Listener 1: Watch THIS student's pass document in real time
    unsubPassDoc = onSnapshot(doc(db, "passes", passId), (docSnap) => {
        if (isDisposed) return;

        if (!docSnap.exists()) {
            cleanup();
            onRemoteRejected("deleted");
            return;
        }

        const data = docSnap.data();
        const serverCreated = toMillisSafe(data.createdAt);
        if (serverCreated) joinedAtMs = serverCreated;

        if (data.status === "pending_student") {
            const prevStatus = currentStatus;
            currentStatus = "pending_student";
            const serverPromoted = toMillisSafe(data.promotedAt);
            promotedAtMs = serverPromoted || (prevStatus === "pending_student" ? promotedAtMs : Date.now()) || Date.now();
            claimWindowExpiredNoSwap = false;

            const remainingSec = claimTimeoutSec - ((Date.now() - promotedAtMs) / 1000);
            if (remainingSec > 0) {
                renderClaimMode(els, destination, remainingSec);
            } else {
                renderClaimMode(els, destination, 0);
                triggerTimeoutSwap();
            }
        } else if (data.status === "waitlist") {
            currentStatus = "waitlist";
            promotedAtMs = null;
            claimWindowExpiredNoSwap = false;
            renderWaitingMode(els, destination, lastKnownPosition);
        } else if (data.status === "active" || data.status === "active_bypassed") {
            cleanup();
            onRemoteApproved({ id: docSnap.id, ...data });
        } else if (["rejected", "cancelled", "deleted"].includes(data.status)) {
            cleanup();
            onRemoteRejected(data.status);
        }
    }, (error) => {
        console.error("Error listening to student waitlist pass:", error);
    });

    // Listener 2: Watch the live waitlist queue for THIS destination
    const queueQ = query(
        collection(db, "passes"),
        where("destination", "==", destination),
        where("status", "==", "waitlist")
    );

    unsubQueue = onSnapshot(queueQ, (snapshot) => {
        if (isDisposed) return;

        const waitingList = [];
        snapshot.forEach((docSnap) => waitingList.push({ id: docSnap.id, ...docSnap.data() }));
        waitingList.sort((a, b) => {
            const diff = (toMillisSafe(a.createdAt) || 0) - (toMillisSafe(b.createdAt) || 0);
            return diff !== 0 ? diff : a.id.localeCompare(b.id);
        });

        waitingBehindCount = waitingList.filter((p) => p.id !== passId).length;

        if (currentStatus === "waitlist") {
            const myIndex = waitingList.findIndex((p) => p.id === passId);
            lastKnownPosition = myIndex >= 0 ? myIndex + 1 : 1;
            renderWaitingMode(els, destination, lastKnownPosition);
        } else if (currentStatus === "pending_student" && claimWindowExpiredNoSwap && waitingBehindCount > 0) {
            triggerTimeoutSwap();
        }
    }, (error) => {
        console.error("Error listening to destination waitlist queue:", error);
    });

    // Button Listeners
    els.btnClaim?.addEventListener("click", () => {
        if (isDisposed || currentStatus !== "pending_student") return;
        els.btnClaim.disabled = true;
        els.btnClaim.innerText = "Claiming...";
        cleanup();
        onClaim();
    });

    els.btnLeave?.addEventListener("click", () => {
        if (isDisposed) return;
        els.btnLeave.disabled = true;
        const wasHoldingSpot = currentStatus === "pending_student";
        cleanup();
        onCancel(wasHoldingSpot);
    });
}