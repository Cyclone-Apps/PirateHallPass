// public/js/modules/pass-engine/pe-admin-history.js
import { db } from "../../firebase-config.js";
import { 
    collection, 
    query, 
    where, 
    onSnapshot, 
    updateDoc, 
    doc,
    getDocs
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getSpoofSafeTimestamp, getAdjustedNow } from "../time-engine.js";

const passesRef = collection(db, "passes");
const HISTORY_STATUSES = new Set(["returned", "returned_bypassed", "archived", "fraudulent_review"]);

/**
 * Listens for Returned, Archived, and Fraudulent passes from YESTERDAY and TODAY only.
 * Prevents downloading the entire school year's pass history on every teacher console!
 */
export function listenToPassHistory(callback) {
    const yesterdayStart = getAdjustedNow();
    yesterdayStart.setHours(0, 0, 0, 0);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    // Single-field range query on createdAt requires NO composite index
    const q = query(passesRef, where("createdAt", ">=", yesterdayStart));

    return onSnapshot(q, (snapshot) => {
        const passes = [];
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (HISTORY_STATUSES.has(data.status)) {
                passes.push({ id: docSnap.id, ...data });
            }
        });
        callback(passes); 
    }, (error) => {
        console.error("Error listening to pass history:", error);
    });
}

/**
 * Edits a past pass's destination and/or start/end times
 */
export async function editPassHistory(passId, updates, editorName) {
    try {
        const passDoc = doc(db, "passes", passId);
        await updateDoc(passDoc, {
            ...updates,
            editedBy: editorName,
            editedAt: getSpoofSafeTimestamp()
        });
        return true;
    } catch (error) {
        console.error("Failed to edit pass:", error);
        return false;
    }
}

/**
 * Flags a pass as fraudulent and moves it to Admin Review
 */
export async function flagPassFraudulent(passId, explanation) {
    try {
        const passDoc = doc(db, "passes", passId);
        await updateDoc(passDoc, {
            status: "fraudulent_review", 
            fraudExplanation: explanation,
            flaggedAt: getSpoofSafeTimestamp()
        });
        return true;
    } catch (error) {
        console.error("Failed to flag pass:", error);
        return false;
    }
}

/**
 * Fetches completed/archived passes for the Admin History Viewer.
 * OPTIMIZED: Only queries Firestore for the requested date range (YYYY-MM-DD).
 * Uses a single-field createdAt range query (ZERO composite indexes required).
 */
export async function fetchAdminPassHistory(startDateStr = null, endDateStr = null) {
    try {
        let q;
        const constraints = [];

        if (startDateStr) {
            const start = new Date(`${startDateStr}T00:00:00`);
            if (!isNaN(start)) constraints.push(where("createdAt", ">=", start));
        }

        if (endDateStr) {
            const end = new Date(`${endDateStr}T23:59:59.999`);
            if (!isNaN(end)) constraints.push(where("createdAt", "<=", end));
        }

        if (constraints.length > 0) {
            q = query(passesRef, ...constraints);
        } else {
            // Only falls back to full history if admin explicitly clears BOTH dates
            q = query(passesRef, where("status", "in", Array.from(HISTORY_STATUSES)));
        }

        const snapshot = await getDocs(q);
        const passes = [];
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (HISTORY_STATUSES.has(data.status)) {
                passes.push({ id: docSnap.id, ...data });
            }
        });
        return passes;
    } catch (error) {
        console.error("Error fetching admin history:", error);
        return [];
    }
}