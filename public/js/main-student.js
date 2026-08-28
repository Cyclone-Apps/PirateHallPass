// =====================================================================
// 🏫 STUDENT DASHBOARD MODULE (THE CENTRAL BOOTSTRAPPER & HUB)
// FILE: public/js/main-student.js
// =====================================================================
// This file acts as the primary "facade" for the Student Dashboard. 
// It initializes all global configurations, mounts UI helpers to the window, 
// and imports/starts the core engines. 
//
// 📌 Need to edit the main app router? Look in `main-student/boot-engine.js`!
// =====================================================================

// ---------------------------------------------------------
// 1. GLOBAL VARIABLES & CONFIGURATION
// ---------------------------------------------------------
import { db } from "./firebase-config.js";
window.db = db;
import './features/f-scheduled-pass-engine.js'; // Global side-effects for scheduled passes

// ---------------------------------------------------------
// 2. EXPORTS: UI HELPERS & MESSAGE CENTER
// ---------------------------------------------------------
// 📂 Files: main-student/message-center.js & main-student/ui-helpers.js
// Contains: Message Center UI, loading indicators, and fallback formatters.
export { renderMessageCenter } from "./main-student/message-center.js";
export { markDataReady, getCorridorForRoom, fallbackFormatName, fallbackLastName, getTeacherProfileFromDB } from "./main-student/ui-helpers.js";

// ---------------------------------------------------------
// 3. MAP ENGINE INITIALIZATION
// ---------------------------------------------------------
// 📂 Files: features/f-room-names.js & main-student/ui-helpers.js
// Contains: Teacher name overlays and interactive SVG map functions.
import { loadStaffForMap, hideTeacherNamesOnMap, getTeachersForRoom, isNoCheckInRoom, buildStaffDropdownHTML } from "./features/f-room-names.js";
import { setupMapOverlays } from "./main-student/ui-helpers.js";

// Attach map functions to the global window so the HTML SVGs can interact with them
setupMapOverlays();
window.hideTeacherNamesOnMap = hideTeacherNamesOnMap;
window.getTeachersForRoom = getTeachersForRoom;
window.isNoCheckInRoom = isNoCheckInRoom;
window.buildStaffDropdownHTML = buildStaffDropdownHTML;

// Immediately fetch the staff list in the background
loadStaffForMap();

// ---------------------------------------------------------
// 4. TIME & SLEEP ENGINES
// ---------------------------------------------------------
// 📂 Files: modules/time-engine.js & main-student/sleep-engine.js
// Contains: Device sync clocks and idle timeout handling for kiosk iPads.
import { initializeTimeEngine } from "./modules/time-engine.js";
import { initSleepEngine } from "./main-student/sleep-engine.js";

initializeTimeEngine();
initSleepEngine();

// ---------------------------------------------------------
// 5. EVENT HANDLERS
// ---------------------------------------------------------
// 📂 File: main-student/click-handlers.js
// Contains: Global event listeners for modal close buttons, dropdowns, etc.
import { initClickHandlers } from "./main-student/click-handlers.js";
initClickHandlers();

// ---------------------------------------------------------
// 6. START THE CORE APP ENGINE
// ---------------------------------------------------------
// 📂 File: main-student/boot-engine.js
// Contains: Firebase auth listeners, Proxy Mode detection, and the massive 
// `listenToStudentPass` router that switches UI screens based on pass state.
import { bootStudentApp } from "./main-student/boot-engine.js";
bootStudentApp();