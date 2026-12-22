// =====================================================================
// 🧹 BACKGROUND PASS SWEEPER (TEACHER CONSOLE)
// FILE: public/js/features/pass-sweeper.js
// =====================================================================
import { db } from "../firebase-config.js";
import {
    doc,
    runTransaction,
    collection,
    query,
    where,
    getDocs,
    writeBatch,
    deleteField
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { PASS_SETTINGS } from "../../settings.js";
import { processRoomRelease } from "../modules/pass-engine/pe-mutations.js";

const SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

function toDateSafe(timeTarget) {
    if (!timeTarget) return null;
    if (typeof timeTarget.toDate === "function") return timeTarget.toDate();
    if (typeof timeTarget.seconds === "number") return new Date(timeTarget.seconds * 1000);
    const d = new Date(timeTarget);
    return Number.isNaN(d.getTime()) ? null : d;
}

export function startBackgroundSweeper(teacherEmail) {
    setTimeout(() => attemptSweep(teacherEmail), 5000);
    setInterval(() => attemptSweep(teacherEmail), SWEEP_INTERVAL_MS);
}

async function attemptSweep(teacherEmail) {
    const sweeperRef = doc(db, "system", "sweeper");

    try {
        const wonLock = await runTransaction(db, async (transaction) => {
            const sweepDoc = await transaction.get(sweeperRef);
            if (!sweepDoc.exists()) return false;

            const lastSweep = sweepDoc.data().lastSweepTime?.toDate() || new Date(0);
            const now = new Date();
            const timeSinceLastSweep = now - lastSweep;

            if (timeSinceLastSweep < (SWEEP_INTERVAL_MS - 30000)) {
                return false;
            }

            transaction.update(sweeperRef, {
                lastSweepTime: now,
                lastSweptBy: teacherEmail || "Unknown Teacher"
            });
            return true;
        });

        if (!wonLock) {
            console.log("🧹 Sweep skipped: Another console already handled it this cycle.");
            return;
        }

        console.log("🧹 Lock acquired. Sweeping for expired active and waitlist passes...");
        await executeSweep();
    } catch (error) {
        console.error("Error attempting sweep transaction:", error);
    }
}

async function executeSweep() {
    const passesRef = collection(db, "passes");
    const now = new Date();
    const batch = writeBatch(db);
    let mutationCount = 0;

    // Track destinations where a spot opened so we can promote Waitlist #1 afterward
    const destinationsToRelease = new Map(); // destination -> destinationCategory

    // =================================================================
    // 1. SWEEP EXPIRED ACTIVE / OVERRIDDEN PASSES (25m simple / 40m complex)
    // =================================================================
    const activePassesQuery = query(passesRef, where("status", "in", ["active", "active_bypassed"]));
    const activeSnap = await getDocs(activePassesQuery);

    if (!activeSnap.empty) {
        console.log(`🧹 Evaluating ${activeSnap.size} active passes for timeouts...`);

        activeSnap.forEach((docSnap) => {
            const pass = docSnap.data();
            const startTime = toDateSafe(pass.acceptedAt || pass.createdAt);

            if (!startTime) {
                console.warn(`⚠️ Sweeper skipped pass ${docSnap.id}: No valid starting timestamp found.`);
                return;
            }

            const elapsedMinutes = (now - startTime) / (1000 * 60);
            const timeoutLimit = pass.requiresCheckIn
                ? PASS_SETTINGS.complexPassTimeoutMinutes
                : PASS_SETTINGS.simplePassTimeoutMinutes;

            console.log(`   - Pass ${docSnap.id}: Active for ${Math.round(elapsedMinutes)} mins (Limit: ${timeoutLimit} mins)`);

            if (elapsedMinutes >= timeoutLimit) {
                const existingComments = pass.comments ? `${pass.comments}, ` : "";
                const nextStatus = pass.status === "active_bypassed" ? "returned_bypassed" : "returned";

                batch.update(docSnap.ref, {
                    status: nextStatus,
                    returnedAt: now,
                    comments: `${existingComments}System Auto-Sweep`
                });
                mutationCount++;

                if (pass.destination) {
                    destinationsToRelease.set(pass.destination, pass.destinationCategory || null);
                }
            }
        });
    }

    // =================================================================
    // 2. WAITLIST SAFETY NET (Closed-iPad 12m Auto-Clear + 90s Claim Swap)
    // =================================================================
    const claimTimeoutSec = PASS_SETTINGS.waitlistClaimTimeoutSeconds || 90;
    const autoClearMin = PASS_SETTINGS.waitlistAutoClearMinutes || 12;

    const waitlistQuery = query(passesRef, where("status", "in", ["waitlist", "pending_student"]));
    const waitlistSnap = await getDocs(waitlistQuery);

    if (!waitlistSnap.empty) {
        console.log(`🧹 Evaluating ${waitlistSnap.size} waitlist/claim passes...`);

        const survivingWaitlistByDest = new Map();
        const expiredClaimDocs = [];

        // 2a. Auto-clear any waitlist or pending_student entry older than 12 minutes
        waitlistSnap.forEach((docSnap) => {
            const pass = docSnap.data();
            const createdTime = toDateSafe(pass.createdAt);

            if (createdTime && ((now - createdTime) / (1000 * 60)) >= autoClearMin) {
                const existingComments = pass.comments ? `${pass.comments}, ` : "";
                batch.update(docSnap.ref, {
                    status: "cancelled",
                    promotedAt: deleteField(),
                    comments: `${existingComments}Waitlist Auto-Clear (${autoClearMin}m)`
                });
                mutationCount++;

                if (pass.status === "pending_student" && pass.destination) {
                    destinationsToRelease.set(pass.destination, pass.destinationCategory || null);
                }
                return;
            }

            if (pass.status === "waitlist" && pass.destination) {
                if (!survivingWaitlistByDest.has(pass.destination)) {
                    survivingWaitlistByDest.set(pass.destination, []);
                }
                survivingWaitlistByDest.get(pass.destination).push(docSnap);
            } else if (pass.status === "pending_student" && pass.destination) {
                const promotedTime = toDateSafe(pass.promotedAt || pass.createdAt);
                if (promotedTime && ((now - promotedTime) / 1000) >= claimTimeoutSec) {
                    expiredClaimDocs.push(docSnap);
                }
            }
        });

        // Sort surviving waitlists oldest-first so index 0 is always Waitlist #1
        survivingWaitlistByDest.forEach((docs) => {
            docs.sort((a, b) => {
                const tA = toDateSafe(a.data().createdAt)?.getTime() || 0;
                const tB = toDateSafe(b.data().createdAt)?.getTime() || 0;
                return tA !== tB ? tA - tB : a.id.localeCompare(b.id);
            });
        });

        // 2b. Swap any closed-iPad pending_student past 90s with Waitlist #1
        expiredClaimDocs.forEach((claimDoc) => {
            const dest = claimDoc.data().destination;
            const queue = survivingWaitlistByDest.get(dest);

            if (queue && queue.length > 0) {
                const nextInLine = queue.shift();
                batch.update(claimDoc.ref, {
                    status: "waitlist",
                    promotedAt: deleteField()
                });
                batch.update(nextInLine.ref, {
                    status: "pending_student",
                    promotedAt: now
                });
                mutationCount += 2;
                console.log(`🔁 [SWEEPER] Swapped stale claim ${claimDoc.id} with Waitlist #1 (${nextInLine.id}) for "${dest}".`);
            }
        });
    }

    if (mutationCount > 0) {
        await batch.commit();
        console.log(`✅ Sweep complete: Committed ${mutationCount} pass updates.`);
    } else {
        console.log("✅ Sweep complete: No expired active or waitlist passes found.");
    }

    // 3. Promote Waitlist #1 for any destination where a spot opened up
    for (const [dest, category] of destinationsToRelease.entries()) {
        await processRoomRelease(dest, category);
    }
}