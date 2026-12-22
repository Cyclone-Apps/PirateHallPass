// =====================================================================
// ⏱️ ACTIVE PASS STATE MACHINE (BI-DIRECTIONAL 4-STAGE REAL-TIME SYNC)
// FILE: public/js/student/active-pass.js
// =====================================================================
import { db } from "../firebase-config.js";
import {
    doc,
    updateDoc,
    serverTimestamp,
    getDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { appendPassToHistory } from "./daily-passes.js";
import { processRoomRelease } from "../modules/pass-engine/pe-mutations.js";
import {
    getElapsedSecondsFromTimestamp,
    showActivePassToast,
    renderActivePassShell,
    updateActivePassBanner,
    renderActiveStageControls,
    updateTimerDisplay,
    resetKioskUI
} from "./active-pass-ui.js";

// Backwards-compatible re-export for any legacy direct imports
export { checkAndRecoverActivePass } from "./active-pass-recovery.js";

let timerInterval = null;
let passSeconds = 0;
let activePassUnsubscribe = null;

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function cleanupActivePassListener() {
    if (typeof activePassUnsubscribe === "function") {
        activePassUnsubscribe();
        activePassUnsubscribe = null;
    }
}

/**
 * Transforms the approval UI into the active pass timer and handles real-time
 * 2-stage and 4-stage synchronization between the student iPad and Teacher Console.
 */
export function transitionToActivePass(passId, requiresCheckIn, destination, overrideState = null, initialSeconds = 0, origin = null) {
    stopTimer();
    cleanupActivePassListener();

    passSeconds = Math.max(0, initialSeconds);
    let currentPassState = overrideState || (requiresCheckIn ? "needs_check_in" : "needs_end");
    let resolvedOrigin = origin || "";
    let isFinished = false;

    renderActivePassShell(destination, requiresCheckIn, resolvedOrigin, currentPassState);
    const passRef = doc(db, "passes", passId);

    const startTimer = () => {
        stopTimer();
        updateTimerDisplay(passSeconds);
        timerInterval = setInterval(() => {
            passSeconds++;
            updateTimerDisplay(passSeconds);
        }, 1000);
    };

    const handleLocalStageAction = async (actionBtn) => {
        if (isFinished) return;
        actionBtn.disabled = true;
        actionBtn.style.opacity = "0.7";

        try {
            if (currentPassState === "needs_check_in") {
                stopTimer();
                currentPassState = "checked_in";
                renderControls();
                await updateDoc(passRef, { arrivedAt: serverTimestamp() });
            } else if (currentPassState === "checked_in") {
                passSeconds = 0;
                currentPassState = "needs_end";
                startTimer();
                renderControls();
                await updateDoc(passRef, { departedAt: serverTimestamp() });
            } else if (currentPassState === "needs_end") {
                isFinished = true;
                cleanupActivePassListener();
                stopTimer();

                const passSnap = await getDoc(passRef);
                const passData = passSnap.exists()
                    ? { id: passSnap.id, ...passSnap.data() }
                    : { id: passId, destination };

                await updateDoc(passRef, {
                    returnedAt: serverTimestamp(),
                    status: "returned"
                });

                await processRoomRelease(
                    passData.destination || destination,
                    passData.destinationCategory || null
                );

                passData.status = "returned";
                appendPassToHistory(passData, window.currentUser);
                resetKioskUI();
            }
        } catch (error) {
            console.error("Error updating pass state:", error);
            isFinished = false;
            showActivePassToast("Network error updating pass. Please try again.");
            actionBtn.disabled = false;
            actionBtn.style.opacity = "1";
        }
    };

    const renderControls = () => {
        renderActiveStageControls(currentPassState, handleLocalStageAction);
        updateActivePassBanner(destination, requiresCheckIn, resolvedOrigin, currentPassState);
    };

    // Real-time listener: syncs ALL remote teacher/admin actions
    activePassUnsubscribe = onSnapshot(passRef, (docSnap) => {
        if (isFinished) return;

        if (!docSnap.exists()) {
            isFinished = true;
            cleanupActivePassListener();
            stopTimer();
            resetKioskUI();
            return;
        }

        const data = docSnap.data();

        // Hydrate origin name for the banner if it was not passed explicitly
        if (!resolvedOrigin && (data.originRoom || data.origin)) {
            resolvedOrigin = data.originRoom || data.origin;
            updateActivePassBanner(destination, requiresCheckIn, resolvedOrigin, currentPassState);
        }

        // 1. Remote Return / End Pass
        if (data.status === "returned" || data.status === "returned_bypassed") {
            isFinished = true;
            cleanupActivePassListener();
            stopTimer();
            appendPassToHistory({ id: docSnap.id, ...data }, window.currentUser);
            resetKioskUI();
            return;
        }

        // 2. Remote Cancellation / Deletion
        if (["deleted", "cancelled", "rejected"].includes(data.status)) {
            isFinished = true;
            cleanupActivePassListener();
            stopTimer();
            resetKioskUI();
            return;
        }

        // 3. Remote 4-Stage Progression (Arrived / Departed from Teacher/Admin Console)
        if (requiresCheckIn) {
            const remoteState = data.departedAt
                ? "needs_end"
                : data.arrivedAt
                    ? "checked_in"
                    : "needs_check_in";

            if (remoteState !== currentPassState) {
                console.log(`🔄 [ACTIVE PASS] Remote stage change: ${currentPassState} -> ${remoteState}`);
                currentPassState = remoteState;

                if (remoteState === "checked_in") {
                    stopTimer();
                } else if (remoteState === "needs_end") {
                    passSeconds = getElapsedSecondsFromTimestamp(data.departedAt);
                    startTimer();
                } else {
                    passSeconds = getElapsedSecondsFromTimestamp(data.acceptedAt || data.createdAt);
                    startTimer();
                }

                renderControls();
            }
        }
    });

    renderControls();
    updateTimerDisplay(passSeconds);
    if (currentPassState !== "checked_in") {
        startTimer();
    }
}