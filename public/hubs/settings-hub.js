// =====================================================================
// ⚙️ ADMIN SETTINGS HUB
// FILE: public/hubs/settings-hub.js
// =====================================================================
// This file is the central import/export barrel for the Admin UI.
// Any file needing settings or configuration functions imports from here.
// =====================================================================

// ---------------------------------------------------------
// 1. LOCATION LIMITS & CAPACITY SETTINGS (ZERO-READ DISPLAY)
// ---------------------------------------------------------
// 📁 File: ../js/settings/restrict-location.js
// Contains:
// - renderLocationLimitsUI() -> Injects the read-only summary cards,
//   Mr. Orr contact notice, and room capacity accordion directly from
//   public/settings.js (zero Firestore reads).
export { renderLocationLimitsUI } from "../js/settings/restrict-location.js";