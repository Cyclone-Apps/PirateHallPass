// =====================================================================
// 🔄 ACTIVE PASS RECOVERY ENGINE (RUNS ON INITIAL LOAD)
// FILE: public/js/student/active-pass-recovery.js
// =====================================================================
// Companion module for active-pass.js. Checks Firestore on student
// startup for any interrupted `active` or `active_bypassed` pass,
// rebuilds the DOM skeleton, and recalibrates the stage & timer.
// =====================================================================
import { db } from "../firebase-config.js";
import {
    collection,
    query,
    where,
    getDocs
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { transitionToActivePass } from "./active-pass.js";
import {
    ensureActivePassSkeleton,
    getElapsedSecondsFromTimestamp
} from "./active-pass-ui.js";

/**
 * Queries Firestore on initial load for an unfinished active pass belonging
 * to `studentEmail`. If found, restores the Active Pass UI and returns true.
 */
export async function checkAndRecoverActivePass(studentEmail) {
    console.log("🛠️ [DEBUG] checkAndRecoverActivePass called with:", studentEmail);

    if (!studentEmail) {
        console.log("🛠️ [DEBUG] studentEmail is missing or undefined. Aborting recovery.");
        return false;
    }

    try {
        console.log("🔍 Checking for interrupted passes for:", studentEmail);
        const q = query(
            collection(db, "passes"),
            where("studentEmail", "==", studentEmail),
            where("status", "in", ["active", "active_bypassed"])
        );

        const snap = await getDocs(q);
        if (snap.empty) return false;

        console.log("⚠️ Found an interrupted active pass! Recovering...");
        const passDoc = snap.docs[0];
        const passData = passDoc.data();
        const passId = passDoc.id;

        const requiresCheckIn = passData.requiresCheckIn === true;
        const destination = passData.destination || "Unknown";

        // Recalibrate stage & elapsed timer from the latest recorded timestamp
        let recoveredState = requiresCheckIn ? "needs_check_in" : "needs_end";
        let initialSeconds = 0;

        if (requiresCheckIn && passData.departedAt) {
            recoveredState = "needs_end";
            initialSeconds = getElapsedSecondsFromTimestamp(passData.departedAt);
        } else if (requiresCheckIn && passData.arrivedAt) {
            recoveredState = "checked_in";
            initialSeconds = 0; // Paused while checked in at destination
        } else {
            initialSeconds = getElapsedSecondsFromTimestamp(passData.acceptedAt || passData.createdAt);
        }

        const displayOrigin = passData.originRoom || passData.origin || "Unknown";
        const studentName = passData.studentDisplayName || passData.studentName || window.currentUser?.displayName || "Student";

        ensureActivePassSkeleton(studentName, displayOrigin, destination);
        transitionToActivePass(passId, requiresCheckIn, destination, recoveredState, initialSeconds, displayOrigin);
        return true;
    } catch (error) {
        console.error("🛠️ [DEBUG] CRITICAL CRASH IN RECOVERY ENGINE:", error);
        return false;
    }
}