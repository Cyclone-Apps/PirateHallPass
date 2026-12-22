// =====================================================================
// 🛡️ PASS FLOW SPECIAL HANDLERS (LIVE WAITLIST & PEER RESTRICTIONS)
// FILE: public/js/student/pass-flow-handlers.js
// =====================================================================
// Companion module for pass-flow.js. Handles creating and tracking
// `waitlist` and `pending_restricted` passes without circular imports.
// =====================================================================
import { db } from "../firebase-config.js";
import {
    collection,
    addDoc,
    serverTimestamp,
    doc,
    updateDoc,
    deleteField,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { renderWaitlistScreen } from "./waitlist-ui.js";
import { transitionToActivePass } from "./active-pass.js";
import { ensureActivePassSkeleton } from "./active-pass-ui.js";
import { processRoomRelease } from "../modules/pass-engine/pe-mutations.js";
import {
    buildPassPayload,
    showCheckingModal,
    showModalError,
    closeModal
} from "./pass-flow-modal.js";

let activeRestrictionUnsubscribe = null;

/**
 * Unsubscribes any active remote teacher-override listener for a restricted pass.
 */
export function cleanupRestrictionListener() {
    if (typeof activeRestrictionUnsubscribe === "function") {
        activeRestrictionUnsubscribe();
        activeRestrictionUnsubscribe = null;
    }
}

/**
 * Creates a real Firestore waitlist pass (`status: "waitlist"`) and mounts the
 * live waitlist screen. When claimed, transitions THAT SAME pass to `"pending"`
 * and delegates to the Teacher Approval flow.
 */
export async function enterLiveWaitlist(passContext, flowCallbacks) {
    const { origin, destination, originExact, destExact, destCategory, user } = passContext;
    const { onAttachApproval, onResetFlow } = flowCallbacks;

    const waitlistPayload = buildPassPayload(
        origin, destination, originExact, destExact, destCategory, user, "waitlist"
    );

    const dismissWithError = (message) => {
        showCheckingModal(onResetFlow);
        showModalError(message, "Ok", () => {
            closeModal();
            onResetFlow();
        });
    };

    try {
        const newPassDoc = await addDoc(collection(db, "passes"), waitlistPayload);
        const passId = newPassDoc.id;
        const passDocRef = doc(db, "passes", passId);

        closeModal();

        renderWaitlistScreen(passId, destination, {
            onClaim: async () => {
                try {
                    await updateDoc(passDocRef, {
                        status: "pending",
                        claimedAt: serverTimestamp(),
                        promotedAt: deleteField()
                    });
                    onAttachApproval(passId, origin, destination, waitlistPayload.requiresCheckIn, user, destCategory);
                } catch (err) {
                    console.error("Error claiming waitlist spot:", err);
                    dismissWithError("Error claiming your spot. Please try again.");
                }
            },
            onCancel: async (wasHoldingSpot) => {
                try {
                    await updateDoc(passDocRef, { status: "cancelled", promotedAt: deleteField() });
                    if (wasHoldingSpot) await processRoomRelease(destination, destCategory);
                } catch (err) {
                    console.error("Error cancelling waitlist pass:", err);
                }
                onResetFlow();
            },
            onAutoCleared: async (wasHoldingSpot) => {
                try {
                    await updateDoc(passDocRef, {
                        status: "cancelled",
                        promotedAt: deleteField(),
                        comments: "Waitlist Auto-Clear (12m timeout)"
                    });
                    if (wasHoldingSpot) await processRoomRelease(destination, destCategory);
                } catch (err) {
                    console.error("Error auto-clearing waitlist pass:", err);
                }
                onResetFlow();
                dismissWithError("Your waitlist request expired after 12 minutes. You may request a new pass if you still need to go.");
            },
            onRemoteApproved: (passData) => {
                ensureActivePassSkeleton(user.displayName || user.email, origin, destination);
                transitionToActivePass(passId, passData.requiresCheckIn ?? waitlistPayload.requiresCheckIn, destination, null, 0, origin);
            },
            onRemoteRejected: (status) => {
                onResetFlow();
                if (status === "rejected") {
                    dismissWithError("Your waitlisted pass was rejected by a teacher.");
                }
            }
        });
    } catch (error) {
        console.error("Error joining waitlist:", error);
        showModalError("Database error while joining waitlist. Please try again.", "Ok", () => {
            closeModal();
            onResetFlow();
        });
    }
}

/**
 * Writes a `pending_restricted` pass so the teacher sees the red Override card
 * on their console, while locking the student iPad to a blind notice with ONLY
 * a "Cancel Request" button (no Approve button on the iPad).
 */
export async function handleRestrictedPass(passContext, peerResult, onResetFlow) {
    const { origin, destination, originExact, destExact, destCategory, user } = passContext;
    const basePayload = buildPassPayload(
        origin, destination, originExact, destExact, destCategory, user, "pending_restricted"
    );

    const restrictedPayload = {
        ...basePayload,
        restrictionLevel: "red",
        restrictionType: "peer_conflict",
        restrictionReason: "Admin No-Contact Restriction",
        restrictedPeer: peerResult.peerId || "Unknown",
        restrictedPeerName: peerResult.peerName || "Restricted Peer"
    };

    try {
        const newPassDoc = await addDoc(collection(db, "passes"), restrictedPayload);
        const passDocRef = doc(db, "passes", newPassDoc.id);
        let isResolved = false;

        showModalError(
            "Pass unavailable at this time due to Personal Pass Availability. Please wait for your teacher or tap Cancel Request.",
            "Cancel Request",
            async () => {
                if (isResolved) return;
                isResolved = true;
                cleanupRestrictionListener();
                try {
                    await updateDoc(passDocRef, { status: "cancelled" });
                } catch (err) {
                    console.error("Failed to cancel restricted pass:", err);
                }
                closeModal();
                onResetFlow();
            }
        );

        cleanupRestrictionListener();
        activeRestrictionUnsubscribe = onSnapshot(passDocRef, (docSnap) => {
            if (!docSnap.exists() || isResolved) return;
            const data = docSnap.data();

            if (data.status === "active_bypassed" || data.status === "active") {
                isResolved = true;
                cleanupRestrictionListener();
                closeModal();
                ensureActivePassSkeleton(user.displayName || user.email, origin, destination);
                transitionToActivePass(newPassDoc.id, basePayload.requiresCheckIn, destination, null, 0, origin);
            } else if (["rejected", "cancelled", "deleted"].includes(data.status)) {
                isResolved = true;
                cleanupRestrictionListener();
                showModalError("Your pass request was denied by your teacher.", "Ok", () => {
                    closeModal();
                    onResetFlow();
                });
            }
        });
    } catch (error) {
        console.error("Error logging restricted pass:", error);
        showModalError(
            "Pass unavailable at this time due to Personal Pass Availability, please wait a few minutes before trying again.",
            "Ok",
            () => {
                closeModal();
                onResetFlow();
            }
        );
    }
}