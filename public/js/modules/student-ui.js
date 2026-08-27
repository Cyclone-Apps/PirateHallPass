// =====================================================================
// 🏫 STUDENT UI MODULE (THE CENTRAL HUB)
// FILE: public/js/modules/student-ui.js
// =====================================================================
// This file acts as a "barrel" or "facade". It initializes all the required 
// global variables for the Student Dashboard UI, and then imports and re-exports 
// all the specialized functions from the smaller sub-files. 
//
// 📌 Need to make an update? Look at the descriptions below to know which file to edit!
// =====================================================================

// ---------------------------------------------------------
// 1. GLOBAL UI VARIABLES
// ---------------------------------------------------------
// Keep a global reference to the student's profile so the 1-second interval can read it!
window.currentStudentProfile = null;
// Pre-initialize global variables so re-renders don't wipe data out!
window.menuData = window.menuData || { today: "🔄 Loading...", tomorrow: "🔄 Loading..." };
window.showingTomorrow = window.showingTomorrow || false;
window.currentRotationDayText = window.currentRotationDayText || "🔄 Loading Day...";
window.currentAdminAnnouncementText = window.currentAdminAnnouncementText || "";


// ---------------------------------------------------------
// 2. EXPORTS: CORE WIDGETS & MODALS
// ---------------------------------------------------------
// 📂 File: student-ui/ui-core.js
// Contains: 
// - renderStudentIdleScreen() -> Builds the main "Where to?" screen.
// - renderMapModal()          -> Injects the interactive SVG map popup.
// - renderStaffModal()        -> Injects the searchable teacher selection popup.
export { renderStudentIdleScreen, renderMapModal, renderStaffModal } from "./student-ui/ui-core.js";


// ---------------------------------------------------------
// 3. EXPORTS: SIDEBAR ENGINE
// ---------------------------------------------------------
// 📂 File: student-ui/ui-sidebar.js
// Contains: 
// - renderStudentSidebar()        -> Builds the right-hand widget (Announcements, Schedule, Menu).
// - updateStudentScheduleWidget() -> The 1-second ticking clock that highlights Current/Next classes.
// - renderRecentTravelsSidebar()  -> Replaces the sidebar if the student has moved too often.
export { renderStudentSidebar, renderRecentTravelsSidebar } from "./student-ui/ui-sidebar.js";


// ---------------------------------------------------------
// 4. EXPORTS: STANDARD PASS SCREENS
// ---------------------------------------------------------
// 📂 File: student-ui/ui-pass-standard.js
// Contains: 
// - renderStudentWaitingScreen() -> The "Teacher Authorization Required" hand-off screen.
// - renderStudentActiveScreen()  -> The big timer screen (Departed, Arrived, Returning states).
export { renderStudentWaitingScreen, renderStudentActiveScreen } from "./student-ui/ui-pass-standard.js";


// ---------------------------------------------------------
// 5. EXPORTS: SPECIAL PASS SCREENS
// ---------------------------------------------------------
// 📂 File: student-ui/ui-pass-special.js
// Contains: 
// - renderStudentWaitlistScreen()         -> The orange "Queue/Capacity" screen.
// - renderStudentAcceptScreen()           -> The green "Claim Your Spot" screen.
// - renderStudentBlindRestrictionScreen() -> The red "Temporarily Denied" screen.
// - renderStudentScheduledScreen()        -> The gray "Upcoming Scheduled Pass" screen.
// - renderStudentYellowWarningScreen()    -> The yellow "Frequent Flyer" flagged screen.
// - calculateDynamicQueuePosition()       -> Math helper for waitlist sorting.
export { 
    renderStudentWaitlistScreen, 
    renderStudentAcceptScreen, 
    calculateDynamicQueuePosition, 
    renderStudentBlindRestrictionScreen, 
    renderStudentScheduledScreen, 
    renderStudentYellowWarningScreen 
} from "./student-ui/ui-pass-special.js";


// ---------------------------------------------------------
// 6. EXPORTS: MENU & ANNOUNCEMENT ENGINE
// ---------------------------------------------------------
// 📂 File: student-ui/ui-menus.js
// Contains: 
// - initializeRotationDayEngine() -> The real-time listener hooking into Firebase "daily_info".
// - toggleMenuDay(), updateMenuUI() -> Attached to window for swapping Today/Tomorrow menus.
// - parseMenuData()                 -> Internal helper formatting B- and L- meal tags.
export { initializeRotationDayEngine } from "./student-ui/ui-menus.js";

// Ensure the scheduled screen helper is bound globally for main-student.js
import { renderStudentScheduledScreen } from "./student-ui/ui-pass-special.js";
window.renderStudentScheduledScreen = renderStudentScheduledScreen;