// =====================================================================
// 🎫 PASS ENGINE (THE CENTRAL HUB)
// FILE: public/js/modules/pass-engine.js
// =====================================================================
// This file acts as a "barrel" or "facade" for the entire Pass Engine architecture. 
// It imports and re-exports all the specialized functions from the smaller 
// sub-files located in /public/js/modules/pass-engine/
//
// 📌 Need to make an update? Look at the descriptions below to know which file to edit!
// =====================================================================


// ---------------------------------------------------------
// 1. EXPORTS: REAL-TIME LISTENERS
// ---------------------------------------------------------
// 📂 File: pass-engine/pe-listeners.js
// Contains: 
// - activeStudentPassListener -> A global reference to the student's active listener (so we can kill it).
// - listenToPendingPasses()   -> Pulls pending & waitlisted passes (calculates dynamic waitlist).
// - listenToActivePasses()    -> Listens for currently moving students.
// - listenToBypassedPasses()  -> Monitors bypassed or fraudulent passes for admin review.
// - listenToScheduledPasses() -> Monitors upcoming scheduled passes.
// - listenToWaitlist()        -> Pulls the waitlist for a specific room.
// - listenToStudentPass()     -> The main engine for the Student Kiosk/App.
export { 
    activeStudentPassListener,
    listenToPendingPasses, 
    listenToActivePasses, 
    listenToBypassedPasses, 
    listenToScheduledPasses, 
    listenToWaitlist,
    listenToStudentPass
} from "./pass-engine/pe-listeners.js";


// ---------------------------------------------------------
// 2. EXPORTS: DATABASE MUTATIONS (WRITES/DELETES)
// ---------------------------------------------------------
// 📂 File: pass-engine/pe-mutations.js
// Contains: 
// - updatePassStatus()   -> The master function for changing a pass status (active, returned, etc).
// - processRoomRelease() -> Logic for promoting the next waitlisted student when a spot opens.
// - cancelScheduledPass()-> Deletes a scheduled pass from Firestore.
export { 
    updatePassStatus, 
    processRoomRelease, 
    cancelScheduledPass 
} from "./pass-engine/pe-mutations.js";


// ---------------------------------------------------------
// 3. EXPORTS: USER PROFILES & ROSTERS
// ---------------------------------------------------------
// 📂 File: pass-engine/pe-roster.js
// Contains: 
// - fetchStudentProfileByEmail() -> Queries a single student's profile/schedule data.
// - fetchAllStudents()           -> Downloads and caches the master student list for Autocomplete.
export { 
    fetchStudentProfileByEmail, 
    fetchAllStudents 
} from "./pass-engine/pe-roster.js";


// ---------------------------------------------------------
// 4. EXPORTS: ADMIN & HISTORY ENGINE
// ---------------------------------------------------------
// 📂 File: pass-engine/pe-admin-history.js
// Contains: 
// - listenToPassHistory()   -> Real-time listener for returned/archived passes.
// - editPassHistory()       -> Allows teachers to modify timestamps/destinations of past passes.
// - flagPassFraudulent()    -> Updates a pass status to move it to admin review.
// - fetchAdminPassHistory() -> One-time fetch (getDocs) for loading massive historical tables.
export { 
    listenToPassHistory, 
    editPassHistory, 
    flagPassFraudulent, 
    fetchAdminPassHistory 
} from "./pass-engine/pe-admin-history.js";