// =====================================================================
// 🧩 UI WIDGETS (CENTRAL BARREL / FACADE)
// FILE: public/js/modules/ui-widgets.js
// =====================================================================
// PURPOSE: Single entry point for shared dashboard UI widgets (global
// header/clock/toolbars, pass cards, and student autocomplete).
// Follows the same barrel pattern as pass-engine.js so existing imports
// remain unchanged while sub-modules stay small and maintainable.
//
// ⚠️ AI INSTRUCTION: Preserve these architecture annotations when updating.
// =====================================================================

// ---------------------------------------------------------
// 1. GLOBAL DIALOGS, TOASTS & DELEGATED PASS HANDLERS
// ---------------------------------------------------------
// 📁 File: ./ui-widgets/widget-dialogs.js
// Contains:
// - showWidgetToast() / confirmWidgetAction() -> Non-blocking UI feedback
// - Registers delegated click listener for `.btn-delete-pass-confirm`
// - Registers `window.handleEditPass` global handler for edit buttons
import "./ui-widgets/widget-dialogs.js";

// ---------------------------------------------------------
// 2. GLOBAL HEADER, LIVE CLOCK & ROLE TOOLBARS
// ---------------------------------------------------------
// 📁 File: ./ui-widgets/widget-header.js
// Contains:
// - renderHeader(user, role) -> Renders top nav bar, live clock, logout,
//   OTA updater button, and dynamic Admin/Teacher toolbar ribbons.
export { renderHeader } from "./ui-widgets/widget-header.js";

// ---------------------------------------------------------
// 3. PASS CARDS & LIST RENDERER
// ---------------------------------------------------------
// 📁 File: ./ui-widgets/widget-pass-cards.js
// Contains:
// - renderPassList(passes, containerId, countId) -> Renders pending,
//   waitlist, active (2-stage & 4-stage), flagged, and history pass cards.
// 📁 Companion Helper (internal): ./ui-widgets/widget-pass-actions.js
// - Builds role-aware action buttons, status banners, and duplicate-safe
//   location labels (`formatLocationWithTeacher`).
export { renderPassList } from "./ui-widgets/widget-pass-cards.js";

// ---------------------------------------------------------
// 4. UNIVERSAL STUDENT AUTOCOMPLETE
// ---------------------------------------------------------
// 📁 File: ./ui-widgets/widget-autocomplete.js
// Contains:
// - setupStudentAutocomplete() -> Attaches searchable student dropdowns
//   to any input/dropdown pair across Teacher and Admin modals.
export { setupStudentAutocomplete } from "./ui-widgets/widget-autocomplete.js";