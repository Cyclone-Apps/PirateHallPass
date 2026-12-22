// =====================================================================
// ⏳ WAITING HUB
// FILE: public/hubs/waiting-hub.js
// =====================================================================
// DESCRIPTION: Centralized hub for managing the global loading overlay
// and thinking animations to prevent layout jitter on fast connections.
// =====================================================================

import { showLoading, hideLoading } from "../js/ui/ui-waiting.js";

// 🌟 NEW: Added the CHECKING_DESTINATION message
export const WAITING_MESSAGES = {
    CHECKING_PEERS: "Checking personal pass availability. . .",
    CHECKING_DESTINATION: "Checking Destination Availability. . .",
    SECURING_PASS: "Securing Pass...",
    DOWNLOADING_STUDENTS: "Downloading Student User List",
    DOWNLOADING_TEACHERS: "Downloading Teacher User List",
    DEFAULT: "Loading..."
};

export {
    showLoading,
    hideLoading
};