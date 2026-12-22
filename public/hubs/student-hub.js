// =====================================================================
// 🏴‍☠️ STUDENT DASHBOARD HUB
// FILE: public/hubs/student-hub.js
// =====================================================================
// PURPOSE: This file is the central import/export barrel for the Student UI.
// It provides a single point of entry for all student-facing functions and
// acts as a living map of the application's architecture.
//
// ⚠️ AI INSTRUCTION: DO NOT REMOVE OR TRUNCATE THESE ANNOTATIONS.
// These detailed comments are strictly required to guide development
// context. Always preserve the full descriptions when updating this file.
// =====================================================================

// ---------------------------------------------------------
// 1. DASHBOARD LAYOUT & RENDERING (INITIAL LOAD)
// ---------------------------------------------------------
// 📁 File: ../js/student/student-ui.js
// Contains:
// - renderStudentDashboard() -> Injects the 65/35 quadrant HTML layout.
// - renderStudentHeader() -> Renders the global header with logo and clock.
export { renderStudentDashboard, renderStudentHeader } from "../js/student/student-ui.js";

// ---------------------------------------------------------
// 2. DAILY INFO & MENUS (INITIAL LOAD)
// ---------------------------------------------------------
// 📁 File: ../js/student/student-menu.js
// Contains:
// - initializeRotationDayEngine() -> Real-time listener for "system/daily_info".
// Note: This file also attaches toggleMenuDay() and updateMenuUI() directly
// to the global window object for easy HTML button clicks.
export { initializeRotationDayEngine } from "../js/student/student-menu.js";

// ---------------------------------------------------------
// 3. CACHE PEER RESTRICTIONS (LOCAL STORAGE)
// ---------------------------------------------------------
// 📁 File: ../js/student/peer-restrictions.js
// Contains:
// - cacheUserRestrictionsOnce() -> Downloads who the user is restricted from
//   to LocalStorage on initial load. Does not repeat unless the app is closed/reopened.
// 🌟 ARCHITECTURE NOTE: Keys LocalStorage by daily date (YYYY-MM-DD) so restrictions
//   refresh once per school day while avoiding redundant Firestore reads.
export { cacheUserRestrictionsOnce } from "../js/student/peer-restrictions.js";

// ---------------------------------------------------------
// 4. ACTIVE PASS RECOVERY (INTERRUPTED SESSIONS)
// ---------------------------------------------------------
// 📁 File: ../js/student/active-pass-recovery.js (extracted from active-pass.js)
// Contains:
// - checkAndRecoverActivePass() -> Queries Firestore on load to check if the user
//   has an unfinished pass for the day (active or active_bypassed). If so, it
//   jumps to the Active Pass stage and recalibrates the timer using the original start time.
// 📁 Companion Helper: ../js/student/active-pass-ui.js (shared DOM skeleton & timestamp helpers)
export { checkAndRecoverActivePass } from "../js/student/active-pass-recovery.js";

// ---------------------------------------------------------
// 5. LOCATION SELECTION (DEFAULT KIOSK STATE & RESET POINT)
// ---------------------------------------------------------
// 📁 File: ../js/student/location-categories.js
// Contains:
// - renderLocationCategories() -> Loads the starting and destination button grids.
//   This is now the default screen after checking for active passes, and the screen
//   the app resets to when a pass successfully ends.
// 🌟 ARCHITECTURE NOTE: This file acts as the critical bridge that catches
//   both the friendly UI name ("Mr. Orr"), exact database name ("Brian Orr"),
//   and destination category ("Staff", "Restroom", etc.) from the modals and
//   passes them simultaneously to the orchestrator.
export { renderLocationCategories } from "../js/student/location-categories.js";

// ---------------------------------------------------------
// 6. CATEGORY SELECTION MODALS (STAFF, RESTROOM, ETC.)
// ---------------------------------------------------------
// 📁 Files: ../js/student/staff-list.js (and other selection lists)
// Contains:
// - openStaffSelectorModal() -> Fetches staff from "users" collection, groups by
//   last name, and builds the UI grid.
// 🌟 ARCHITECTURE NOTE: Specifically grabs the exact displayName from the DB
//   and binds it to the button as data-displayname to ensure bulletproof
//   data routing to the Teacher Console (also implemented in office-list.js).
export { openStaffSelectorModal } from "../js/student/staff-list.js";
export { openRestroomSelectorModal } from "../js/student/restroom-list.js";
export { openDrinkSelectorModal } from "../js/student/drink-list.js";
export { openOfficeSelectorModal } from "../js/student/office-list.js";

// ---------------------------------------------------------
// 7. PASS FLOW ORCHESTRATION & MODAL UI (POST-SELECTION)
// ---------------------------------------------------------
// 📁 File: ../js/student/pass-flow.js
// Contains:
// - setPassLocation() -> Tracks origin/destination selections from the UI.
// - processPassHandoff() -> Master Orchestrator. Shows the Pirate Silver popup,
//   awaits peer and capacity checks, and triggers Teacher Approval UI, Live Waitlist,
//   or Peer Restriction override lock.
// 🌟 ARCHITECTURE NOTE: Separates friendly names (for student UI) from exact
//   database names (originTeacher, targetTeacher) and category-driven check-in
//   flags (requiresCheckIn, isNoCheckIn) before sending the payload to Firestore.
// - resetPassFlow() -> Clears current selections and resets the UI to Step 5.
//
// 📁 Companion Helpers (internal to pass-flow, not exported directly):
// - ../js/student/pass-flow-modal.js -> Builds standardized Firestore pass payloads
//   (buildPassPayload) and manages the Pirate Silver checking/error overlay modal.
// - ../js/student/pass-flow-handlers.js -> Handles entering the live Firestore
//   waitlist (enterLiveWaitlist) and locking the iPad during peer-restriction
//   teacher override flows (handleRestrictedPass, cleanupRestrictionListener).
export { setPassLocation, resetPassFlow } from "../js/student/pass-flow.js";

// ---------------------------------------------------------
// 8. PEER HALLWAY CHECK (DATA ENGINE CALLED BY ORCHESTRATOR)
// ---------------------------------------------------------
// 📁 File: ../js/student/peer-restrictions.js
// Contains:
// - checkPeerRestrictions() -> Pure data check returning { restricted: false } or
//   { restricted: true, peerId, peerName } based on active & active_bypassed
//   hallway passes, referencing the daily LocalStorage cache.
export { checkPeerRestrictions } from "../js/student/peer-restrictions.js";

// ---------------------------------------------------------
// 9. LOCATION CAPACITY (DATA ENGINE CALLED BY ORCHESTRATOR)
// ---------------------------------------------------------
// 📁 File: ../js/student/location-check.js
// Contains:
// - checkLocationCapacity() -> Checks PASS_SETTINGS (public/settings.js) and
//   queries Firestore to verify if a destination is open. Returns status
//   object { status: "open" | "closed" | "full", maxCapacity, currentCount }.
export { checkLocationCapacity } from "../js/student/location-check.js";

// ---------------------------------------------------------
// 10. LIVE WAITLIST ENGINE & VIEW (CALLED WHEN DESTINATION IS FULL)
// ---------------------------------------------------------
// 📁 File: ../js/student/waitlist-ui.js
// Contains:
// - renderWaitlistScreen() -> Subscribes to live Firestore waitlist queue & student
//   pass status (waitlist / pending_student). Drives the 90-second Claim-and-Swap
//   countdown (swaps with Waitlist #1 via pe-mutations.js) and 12-minute auto-clear.
//
// 📁 Companion Helper (internal to waitlist-ui, not exported directly):
// - ../js/student/waitlist-view.js -> Pure DOM builder & mode renderers
//   (mountWaitlistPanel, renderWaitingMode, renderClaimMode) plus timestamp
//   and M:SS countdown formatters (toMillisSafe, formatCountdown).

// ---------------------------------------------------------
// 11. PASS APPROVAL (TEACHER HAND-OFF)
// ---------------------------------------------------------
// 📁 File: ../js/student/pass-approval.js
// Contains:
// - renderPassApprovalScreen() -> Renders the massive UI for the teacher
//   to review the student's origin and destination before accepting.
export { renderPassApprovalScreen } from "../js/student/pass-approval.js";

// ---------------------------------------------------------
// 12. ACTIVE PASS STATE MACHINE
// ---------------------------------------------------------
// 📁 File: ../js/student/active-pass.js
// Contains:
// - transitionToActivePass() -> Transforms the approval UI into the active
//   pass timer, handles bi-directional real-time 4-stage sync with Teacher/Admin
//   consoles, triggers waitlist release on End Pass, and resets to Step 5 when done.
//
// 📁 Companion Helpers (internal to active-pass, not exported directly):
// - ../js/student/active-pass-ui.js -> Shared #approval-panel DOM skeleton
//   (ensureActivePassSkeleton), timer/badge/button renderers, toast helper,
//   timestamp elapsed calculator, and resetKioskUI().
// - ../js/student/active-pass-recovery.js -> Startup recovery engine (exported in Section 4).
export { transitionToActivePass } from "../js/student/active-pass.js";

// ---------------------------------------------------------
// 13. DAILY PASS HISTORY (LOCAL CACHE & UI)
// ---------------------------------------------------------
// 📁 File: ../js/student/daily-passes.js
// Contains:
// - loadDailyPassHistory(user) -> Queries Firestore on load for today's completed passes,
//   sorts them chronologically (earliest first), caches to LocalStorage, and renders the UI.
// - appendPassToHistory(passData, user) -> Pushes a newly returned pass directly to the bottom
//   of the local cache and re-renders the UI to avoid expensive database re-queries.
export { loadDailyPassHistory, appendPassToHistory } from "../js/student/daily-passes.js";