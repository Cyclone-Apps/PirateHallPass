// =====================================================================
// ⚙️ GLOBAL PASS SETTINGS (SOLE SOURCE OF TRUTH - ZERO FIRESTORE READS)
// FILE: public/settings.js
// =====================================================================

export const PASS_SETTINGS = {
    // ---------------------------------------------------------
    // 1. PASS TIMEOUTS (Auto-Sweep Limits)
    // ---------------------------------------------------------
    simplePassTimeoutMinutes: 25,
    complexPassTimeoutMinutes: 40,

    // ---------------------------------------------------------
    // 2. WAITLIST TIMERS (Used in Step 2 Live Waitlist & Sweeper)
    // ---------------------------------------------------------
    waitlistClaimTimeoutSeconds: 90, // Swap with Waitlist #1 if not claimed within 90s
    waitlistAutoClearMinutes: 12,    // Auto-cancel stale waitlist entries after 12 mins

    // ---------------------------------------------------------
    // 3. DEFAULT CAPACITIES
    // ---------------------------------------------------------
    simplePassCapacity: 3,     // 2-stage passes (Restroom, Drink, Locker)
    complexPassCapacity: 20,   // 4-stage passes requiring check-in

    // ---------------------------------------------------------
    // 4. COMPLEX CATEGORIES (4-Stage Check-In + Complex Capacity)
    // ---------------------------------------------------------
    // Any pass whose destination category is in this list uses the 4-stage
    // check-in flow (Left Origin -> Arrived Dest -> Left Dest -> Returned)
    // and receives complexPassCapacity (20).
    // All other categories (Restroom, Drink, Locker) use the 2-stage flow
    // and receive simplePassCapacity (3).
    complexCategories: [
        "Staff",
        "Office",
        "Guidance (Mauss)",
        "Nurse",
        "Elementary",
        "Library"
    ],

    // Destinations that display the blinking "Check in at the office" reminder
    // while still operating as full 4-stage passes
    officeCheckInDestinations: [
        "Nurse",
        "Elementary",
        "Library"
    ],

    // Backwards-compatible alias for any legacy references
    complexDestinations: [
        "Staff",
        "Office",
        "Guidance (Mauss)",
        "Nurse",
        "Elementary",
        "Library"
    ],

    // ---------------------------------------------------------
    // 5. PER-LOCATION CAPACITY OVERRIDES
    // ---------------------------------------------------------
    // Set a specific number (e.g., 1 for single-stall) or 0 to close a room.
    ROOM_CAPACITIES_OVERRIDE: {
        // "Junior High Hall Girls Restroom": 1
    }
};

/**
 * Determines whether a pass requires 4-stage check-in based on its
 * destination category (falls back to destination name if category is omitted).
 */
export function isComplexPass(destinationCategory, destinationName = "") {
    if (destinationCategory) {
        return PASS_SETTINGS.complexCategories.includes(destinationCategory);
    }
    if (destinationName) {
        return PASS_SETTINGS.complexCategories.includes(destinationName);
    }
    return false;
}