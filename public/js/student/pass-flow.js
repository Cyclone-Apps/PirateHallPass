// =====================================================================
// 🚀 PASS CREATION & FIRESTORE FLOW (ORCHESTRATOR)
// FILE: public/js/student/pass-flow.js
// =====================================================================
import { db } from "../firebase-config.js";
import {
    collection,
    addDoc,
    serverTimestamp,
    doc,
    updateDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { checkPeerRestrictions } from "./peer-restrictions.js";
import { checkLocationCapacity } from "./location-check.js";
import { renderPassApprovalScreen } from "./pass-approval.js";
import { transitionToActivePass } from "./active-pass.js";
import { processRoomRelease } from "../modules/pass-engine/pe-mutations.js";
import {
    buildPassPayload,
    showCheckingModal,
    updateModalText,
    showModalError,
    closeModal
} from "./pass-flow-modal.js";
import {
    enterLiveWaitlist,
    handleRestrictedPass,
    cleanupRestrictionListener
} from "./pass-flow-handlers.js";

let currentOrigin = null;
let currentDestination = null;

// Exact database names for bulletproof Teacher/Admin Console routing
let currentOriginExact = null;
let currentDestExact = null;

// Category labels (drives 2-stage vs 4-stage UI & capacity rules)
let currentOriginCategory = null;
let currentDestCategory = null;

let isCheckingCancelled = false;

/**
 * Tracks origin/destination selections from location-categories.js.
 * Accepts optional 3rd param (exact DB displayName) and 4th param (category label).
 */
export function setPassLocation(type, locationName, exactDisplayName = null, category = null) {
    const finalExact = exactDisplayName || locationName;

    if (type === "origin") {
        currentOrigin = locationName;
        currentOriginExact = finalExact;
        currentOriginCategory = category || locationName;
        const originHeader = document.getElementById("header-selected-origin");
        if (originHeader) originHeader.innerText = locationName;
    } else if (type === "destination") {
        currentDestination = locationName;
        currentDestExact = finalExact;
        currentDestCategory = category || locationName;
        const destHeader = document.getElementById("header-selected-destination");
        if (destHeader) destHeader.innerText = locationName;
    }

    if (currentOrigin && currentDestination) {
        processPassHandoff(
            currentOrigin,
            currentDestination,
            currentOriginExact,
            currentDestExact,
            currentDestCategory
        );
    }
}

/**
 * Runs peer restriction and room capacity checks before routing to
 * restricted-override, live waitlist, or normal Teacher Approval.
 */
async function processPassHandoff(origin, destination, originExact, destExact, destCategory) {
    isCheckingCancelled = false;
    const user = window.currentUser || { email: "student@test.com", displayName: "Student", uid: "123" };
    const passContext = { origin, destination, originExact, destExact, destCategory, user };

    const handleCancelCheck = () => {
        isCheckingCancelled = true;
        resetPassFlow();
    };

    showCheckingModal(handleCancelCheck);
    updateModalText("Checking Personal Pass Availability....");

    const peerResult = await checkPeerRestrictions(user.email, user.displayName, user.uid);
    if (isCheckingCancelled) return;

    if (peerResult.restricted) {
        await handleRestrictedPass(passContext, peerResult, resetPassFlow);
        return;
    }

    updateModalText("Checking Location Availability...");
    const locResult = await checkLocationCapacity(destination, destCategory);
    if (isCheckingCancelled) return;

    if (locResult.status === "closed") {
        showModalError("This location is currently unavailable.", "Ok", () => {
            closeModal();
            handleCancelCheck();
        });
        return;
    }

    if (locResult.status === "full") {
        await enterLiveWaitlist(passContext, {
            onAttachApproval: attachApprovalFlow,
            onResetFlow: resetPassFlow
        });
        return;
    }

    await finalizeAndCreatePass(passContext);
}

/**
 * Attaches the Teacher Approval UI and real-time remote approval listener to
 * an existing pending Firestore pass (shared by normal & claimed waitlist passes).
 */
function attachApprovalFlow(passId, origin, destination, requiresCheckIn, user, destCategory) {
    const passDocRef = doc(db, "passes", passId);
    let isResolved = false;

    const unsubscribe = onSnapshot(passDocRef, (docSnap) => {
        if (!docSnap.exists() || isResolved) return;
        const data = docSnap.data();

        if (data.status === "active" || data.status === "active_bypassed") {
            isResolved = true;
            unsubscribe();
            transitionToActivePass(passId, requiresCheckIn, destination, null, 0, origin);
        } else if (["rejected", "cancelled", "deleted"].includes(data.status)) {
            isResolved = true;
            unsubscribe();
            resetPassFlow();
            showCheckingModal(resetPassFlow);
            showModalError("Pass was rejected by a teacher.", "Ok", () => {
                closeModal();
                resetPassFlow();
            });
        }
    });

    renderPassApprovalScreen(
        { name: user.displayName || user.email, email: user.email, id: user.uid },
        origin,
        destination,
        async () => {
            if (isResolved) return;
            isResolved = true;
            unsubscribe();
            await updateDoc(passDocRef, { status: "active", acceptedAt: serverTimestamp() });
            transitionToActivePass(passId, requiresCheckIn, destination, null, 0, origin);
        },
        async () => {
            if (isResolved) return;
            isResolved = true;
            unsubscribe();
            resetPassFlow();
            await updateDoc(passDocRef, { status: "cancelled" });
            await processRoomRelease(destination, destCategory);
        }
    );
}

/**
 * Creates a standard pending pass in Firestore and hands off to Teacher Approval.
 */
async function finalizeAndCreatePass({ origin, destination, originExact, destExact, destCategory, user }) {
    const passData = buildPassPayload(
        origin, destination, originExact, destExact, destCategory, user, "pending"
    );

    try {
        const newPassDoc = await addDoc(collection(db, "passes"), passData);
        closeModal();
        attachApprovalFlow(newPassDoc.id, origin, destination, passData.requiresCheckIn, user, destCategory);
    } catch (error) {
        console.error("Error creating pass:", error);
        showCheckingModal(resetPassFlow);
        showModalError("Database error while creating pass. Please try again.", "Ok", () => {
            closeModal();
            resetPassFlow();
        });
    }
}

/**
 * Resets selections, clears highlights, cleans up panels/listeners, and returns
 * the kiosk to the "Start A New Pass" default state.
 */
export function resetPassFlow() {
    cleanupRestrictionListener();

    currentOrigin = null;
    currentDestination = null;
    currentOriginExact = null;
    currentDestExact = null;
    currentOriginCategory = null;
    currentDestCategory = null;

    const originHeader = document.getElementById("header-selected-origin");
    const destHeader = document.getElementById("header-selected-destination");
    if (originHeader) originHeader.innerText = "Select...";
    if (destHeader) destHeader.innerText = "Select...";

    document.querySelectorAll(".category-btn").forEach((b) => {
        b.setAttribute("data-selected", "false");
        b.style.backgroundColor = "#fff";
        b.style.borderColor = "#eee";
        const subLabel = b.querySelector(".sub-label");
        if (subLabel) subLabel.style.display = "none";
        const popupInd = b.querySelector(".popup-indicator");
        if (popupInd) popupInd.style.display = "block";
    });

    const originPanel = document.getElementById("origin-selection");
    const destPanel = document.getElementById("destination-selection");
    if (originPanel) originPanel.style.display = "none";
    if (destPanel) destPanel.style.display = "none";

    const startBtnContainer = document.getElementById("start-pass-container");
    if (startBtnContainer) startBtnContainer.style.display = "flex";

    document.getElementById("approval-panel")?.remove();
    document.getElementById("waitlist-panel")?.remove();
}