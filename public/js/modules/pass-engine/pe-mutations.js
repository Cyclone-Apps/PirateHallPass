// =====================================================================
// 🔄 PASS ENGINE: DATABASE MUTATIONS & WAITLIST PROMOTION
// FILE: public/js/modules/pass-engine/pe-mutations.js
// =====================================================================
import { db } from "../../firebase-config.js";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    deleteField,
    writeBatch,
    query,
    where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getSpoofSafeTimestamp } from "../time-engine.js";
import { PASS_SETTINGS, isComplexPass } from "../../../settings.js";

const passesRef = collection(db, "passes");

/**
 * Safely converts a Firestore Timestamp or Date-like value to epoch milliseconds.
 */
function toMillisSafe(ts) {
    if (!ts) return 0;
    if (typeof ts.toMillis === "function") return ts.toMillis();
    if (typeof ts.toDate === "function") return ts.toDate().getTime();
    if (typeof ts.seconds === "number") return ts.seconds * 1000;
    const ms = new Date(ts).getTime();
    return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Resolves the configured max capacity for a room from settings.js (zero DB reads).
 */
function getRoomMaxCapacity(roomId, destinationCategory = null) {
    if (PASS_SETTINGS.ROOM_CAPACITIES_OVERRIDE[roomId] !== undefined) {
        return PASS_SETTINGS.ROOM_CAPACITIES_OVERRIDE[roomId];
    }
    if (isComplexPass(destinationCategory, roomId)) {
        return PASS_SETTINGS.complexPassCapacity;
    }
    return PASS_SETTINGS.simplePassCapacity;
}

/**
 * Counts how many passes are currently occupying a capacity slot for a room
 * (active, active_bypassed, or pending_student waiting to claim).
 */
async function countOccupyingPasses(roomId) {
    const occupyingStatuses = ["active", "active_bypassed", "pending_student"];
    try {
        const q = query(
            passesRef,
            where("destination", "==", roomId),
            where("status", "in", occupyingStatuses)
        );
        const snap = await getDocs(q);
        return snap.size;
    } catch (error) {
        if (error?.code === "failed-precondition") {
            const fallbackQ = query(passesRef, where("status", "in", occupyingStatuses));
            const fallbackSnap = await getDocs(fallbackQ);
            let count = 0;
            fallbackSnap.forEach((docSnap) => {
                if (docSnap.data().destination === roomId) count++;
            });
            return count;
        }
        throw error;
    }
}

/**
 * Fetches all waitlisted passes for a room and sorts them oldest-first in JS
 * (avoids requiring a Firestore composite index for destination + status + createdAt).
 */
async function getSortedWaitlistDocs(roomId) {
    const waitlistQ = query(
        passesRef,
        where("destination", "==", roomId),
        where("status", "==", "waitlist")
    );
    const snap = await getDocs(waitlistQ);
    const docs = [...snap.docs];
    docs.sort((a, b) => {
        const diff = toMillisSafe(a.data().createdAt) - toMillisSafe(b.data().createdAt);
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
    return docs;
}

/**
 * Updates the status of a pass (e.g., active, returned, rejected, cancelled).
 * Automatically promotes the next waitlisted student AFTER the status update completes.
 */
export async function updatePassStatus(passId, newStatus, extraFields = {}) {
    if (typeof window.showLoading === "function") window.showLoading(400);
    else if (typeof showLoading === "function") showLoading(400);

    try {
        const passDoc = doc(db, "passes", passId);
        const passSnap = await getDoc(passDoc);
        const passData = passSnap.exists() ? passSnap.data() : null;

        if (passData) {
            if (newStatus === "active" && (passData.status === "pending_restricted" || passData.status === "pending_warning")) {
                newStatus = "active_bypassed";
                extraFields.bypassedBy = extraFields.bypassedBy || "Teacher";
            }
            if (newStatus === "returned" && passData.status === "active_bypassed") {
                newStatus = "returned_bypassed";
            }
        }

        const updateData = {
            status: newStatus,
            ...extraFields
        };

        // Safely convert boolean flags to serverTimestamps
        if (extraFields.arrivedAt === true) updateData.arrivedAt = getSpoofSafeTimestamp();
        if (extraFields.departedAt === true) updateData.departedAt = getSpoofSafeTimestamp();

        const isAlreadyActive = passData && (passData.status === "active" || passData.status === "active_bypassed");
        if ((newStatus === "active" || newStatus === "active_bypassed") && !isAlreadyActive) {
            updateData.acceptedAt = getSpoofSafeTimestamp();
        }

        const isAlreadyReturned = passData && (passData.status === "returned" || passData.status === "returned_bypassed");
        if ((newStatus === "returned" || newStatus === "returned_bypassed") && !isAlreadyReturned) {
            updateData.returnedAt = getSpoofSafeTimestamp();
        }

        if (newStatus === "archived" && (!passData || passData.status !== "archived")) {
            updateData.archivedAt = getSpoofSafeTimestamp();
        }

        // Clean undefined values before writing
        Object.keys(updateData).forEach((key) => updateData[key] === undefined && delete updateData[key]);

        // 1. Write the status update FIRST so capacity counts reflect the released spot
        await updateDoc(passDoc, updateData);
        console.log(`Pass ${passId} updated to: ${newStatus}`);

        // 2. Release spot to waitlist if a pass ended, was rejected, cancelled, or deleted
        const releasingStatuses = ["returned", "returned_bypassed", "rejected", "cancelled", "deleted"];
        if (releasingStatuses.includes(newStatus) && passData?.destination) {
            await processRoomRelease(passData.destination, passData.destinationCategory || null);
        }
    } catch (error) {
        console.error("Failed to update pass:", error);
    } finally {
        if (typeof window.hideLoading === "function") window.hideLoading();
        else if (typeof hideLoading === "function") hideLoading();
    }
}

/**
 * Promotes the oldest waitlisted student to `pending_student` when a room has
 * open capacity. Safe and idempotent to call after any return/cancel/sweep.
 */
export async function processRoomRelease(roomId, destinationCategory = null) {
    if (!roomId) return { promoted: false, reason: "missing_room" };

    try {
        const maxCapacity = getRoomMaxCapacity(roomId, destinationCategory);
        if (maxCapacity === 0) {
            return { promoted: false, reason: "room_closed" };
        }

        const occupyingCount = await countOccupyingPasses(roomId);
        if (occupyingCount >= maxCapacity) {
            console.log(`⏳ [WAITLIST] "${roomId}" still at capacity (${occupyingCount}/${maxCapacity}). No promotion.`);
            return { promoted: false, reason: "at_capacity" };
        }

        const waitingDocs = await getSortedWaitlistDocs(roomId);
        if (waitingDocs.length === 0) {
            return { promoted: false, reason: "empty_waitlist" };
        }

        const nextPass = waitingDocs[0];
        await updateDoc(doc(db, "passes", nextPass.id), {
            status: "pending_student",
            promotedAt: getSpoofSafeTimestamp()
        });

        console.log(`✅ [WAITLIST] Promoted pass ${nextPass.id} to pending_student for "${roomId}".`);
        return { promoted: true, promotedPassId: nextPass.id };
    } catch (error) {
        console.error("Error processing room release:", error);
        return { promoted: false, reason: "error", error };
    }
}

/**
 * 90-Second Claim Timeout Swap:
 * If a promoted student (`pending_student`) misses their claim window, swaps them
 * with Waitlist #1 instead of cancelling them:
 *   - Waitlist #1 becomes `pending_student` (with fresh `promotedAt`)
 *   - Expired student returns to `waitlist` (retaining original `createdAt`, placing them at Waitlist #1)
 * If nobody is waiting behind them, leaves them in the claim spot without cancelling.
 */
export async function swapExpiredWaitlistClaim(passId, destination) {
    if (!passId || !destination) return { swapped: false, reason: "invalid_args" };

    try {
        const currentPassRef = doc(db, "passes", passId);
        const currentSnap = await getDoc(currentPassRef);

        if (!currentSnap.exists()) {
            return { swapped: false, reason: "not_found" };
        }

        const currentData = currentSnap.data();
        if (currentData.status !== "pending_student") {
            return { swapped: false, reason: "already_changed" };
        }

        const waitingDocs = (await getSortedWaitlistDocs(destination)).filter((d) => d.id !== passId);
        if (waitingDocs.length === 0) {
            console.log(`⏳ [WAITLIST SWAP] 90s elapsed for ${passId}, but nobody else is waiting for "${destination}". Keeping spot open.`);
            return { swapped: false, reason: "no_one_waiting" };
        }

        const nextInLineDoc = waitingDocs[0];
        const batch = writeBatch(db);

        // Move expired student back into waitlist (original createdAt keeps them at #1)
        batch.update(currentPassRef, {
            status: "waitlist",
            promotedAt: deleteField()
        });

        // Promote Waitlist #1 into the active claim spot
        batch.update(nextInLineDoc.ref, {
            status: "pending_student",
            promotedAt: getSpoofSafeTimestamp()
        });

        await batch.commit();
        console.log(`🔁 [WAITLIST SWAP] Swapped ${passId} back to Waitlist #1 and promoted ${nextInLineDoc.id} for "${destination}".`);
        return { swapped: true, promotedPassId: nextInLineDoc.id };
    } catch (error) {
        console.error("Error swapping expired waitlist claim:", error);
        return { swapped: false, reason: "error", error };
    }
}

/**
 * Cancels (deletes) a scheduled pass permanently.
 */
export async function cancelScheduledPass(passId) {
    try {
        const passDoc = doc(db, "passes", passId);
        await deleteDoc(passDoc);
        console.log(`Pass ${passId} cancelled successfully.`);
        return true;
    } catch (error) {
        console.error("Failed to cancel pass:", error);
        return false;
    }
}