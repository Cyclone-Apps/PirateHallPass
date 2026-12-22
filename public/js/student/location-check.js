// =====================================================================
// 📍 LOCATION CAPACITY CHECKER (HEADLESS DATA ENGINE)
// FILE: public/js/student/location-check.js
// =====================================================================
import { db } from "../firebase-config.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { PASS_SETTINGS, isComplexPass } from "../../settings.js";

/**
 * Checks if a destination is open and returns its status.
 * Uses destinationCategory to determine complex (20) vs simple (3) capacity.
 * Counts active, active_bypassed, and pending_student (reserved waitlist claim) passes.
 * Returns: { status: "open" | "closed" | "full", maxCapacity, currentCount }
 */
export async function checkLocationCapacity(destinationName, destinationCategory = null) {
    try {
        let maxCapacity;

        // 1. Check per-room override first (e.g., 0 = closed, 1 = single-stall)
        if (PASS_SETTINGS.ROOM_CAPACITIES_OVERRIDE[destinationName] !== undefined) {
            maxCapacity = PASS_SETTINGS.ROOM_CAPACITIES_OVERRIDE[destinationName];
        }
        // 2. Category-driven complex capacity (Staff, Office, Guidance (Mauss), Nurse, Elementary, Library)
        else if (isComplexPass(destinationCategory, destinationName)) {
            maxCapacity = PASS_SETTINGS.complexPassCapacity;
        }
        // 3. Default simple capacity (Restroom, Drink, Locker)
        else {
            maxCapacity = PASS_SETTINGS.simplePassCapacity;
        }

        console.log(
            `[CAPACITY ENGINE] Destination: "${destinationName}" | Category: "${destinationCategory || "none"}" | Max Allowance: ${maxCapacity}`
        );

        // Explicitly closed if capacity is 0
        if (maxCapacity === 0) {
            return { status: "closed", maxCapacity: 0, currentCount: 0 };
        }

        const passesRef = collection(db, "passes");
        const occupyingStatuses = ["active", "active_bypassed", "pending_student"];
        let currentActiveCount = 0;

        try {
            const activeDestQuery = query(
                passesRef,
                where("destination", "==", destinationName),
                where("status", "in", occupyingStatuses)
            );
            const activeSnap = await getDocs(activeDestQuery);
            currentActiveCount = activeSnap.size;
        } catch (queryError) {
            // Safe fallback if Firestore ever flags a composite index requirement
            if (queryError?.code === "failed-precondition") {
                const fallbackQuery = query(passesRef, where("status", "in", occupyingStatuses));
                const fallbackSnap = await getDocs(fallbackQuery);
                fallbackSnap.forEach((docSnap) => {
                    if (docSnap.data().destination === destinationName) currentActiveCount++;
                });
            } else {
                throw queryError;
            }
        }

        console.log(`[CAPACITY ENGINE] Current occupying passes to "${destinationName}": ${currentActiveCount}/${maxCapacity}`);

        if (currentActiveCount >= maxCapacity) {
            return { status: "full", maxCapacity, currentCount: currentActiveCount };
        }

        return { status: "open", maxCapacity, currentCount: currentActiveCount };
    } catch (error) {
        console.error("Error checking location capacity:", error);
        return { status: "closed", maxCapacity: 0, currentCount: 0 }; // Fail safe on network error
    }
}