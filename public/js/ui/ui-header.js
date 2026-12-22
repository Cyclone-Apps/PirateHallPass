// =====================================================================
// 🎨 GLOBAL UI HEADER COMPONENT
// FILE: public/js/ui/ui-header.js
// =====================================================================

// Note: Ensure you import these dependencies if they aren't globally available!
// import { startLiveClock } from "../modules/time-engine.js"; 
// import { handleLogout } from "../modules/auth-roles.js";
// import { initOTAUpdater, openOTAModal } from "../modules/ota-updates.js";

export function renderHeader(user, role) {
    const headerContainer = document.getElementById("global-header");
    if (!headerContainer) return;

    // Capitalize the role for display
    const displayRole = role.charAt(0).toUpperCase() + role.slice(1);

    // ==========================================
    // 1. GLOBAL NAV HEADER
    // ==========================================
    headerContainer.innerHTML = `
        <div class="header-logo">
            <img src="logo.png" alt="School Logo" class="school-logo">
            <h1>Pirate Hall Pass</h1>
            <span class="role-badge ${role}">${displayRole}</span>
        </div>
        
        <div style="flex: 1; display: flex; justify-content: center; align-items: center;">
            <div id="live-clock-widget" style="display: flex; flex-direction: column; align-items: center; justify-content: center; color: inherit; font-family: sans-serif; line-height: 1.1;">
                <div id="clock-date" style="font-size: 0.85rem; font-weight: 600; opacity: 0.9;">Loading...</div>
                <div id="clock-time" style="font-size: 1.4rem; font-weight: 900; letter-spacing: 0.5px;">--:--:--</div>
            </div>
        </div>

        <div class="header-user" style="display: flex; align-items: center; gap: 15px;">
            <span id="header-name">${user.displayName}</span>
            <button id="btn-logout" class="toolbar-btn">Logout</button>
            
            <button id="btn-open-ota" style="background: transparent; border: none; font-size: 1.5rem; cursor: pointer; padding: 0 5px;" title="System Settings">⚙️</button>
        </div>
    `;

    // 🚀 Start the clock immediately after injecting the HTML
    if (typeof startLiveClock === "function") startLiveClock();

    const btnLogout = document.getElementById("btn-logout");
    if (btnLogout && typeof handleLogout === "function") {
        btnLogout.addEventListener("click", handleLogout);
    }

    // 🌟 NEW OTA UPDATE WIRING
    if (typeof initOTAUpdater === "function") initOTAUpdater(); // Injects the modal HTML to the bottom of the page
    
    const btnOTA = document.getElementById("btn-open-ota");
    if (btnOTA && typeof openOTAModal === "function") {
        btnOTA.addEventListener("click", openOTAModal);
    }

    // ==========================================
    // 2. DYNAMIC TOOLBAR RIBBONS
    // ==========================================
    // Render whichever toolbar physically exists on the HTML page!
    
    const adminToolbar = document.getElementById("admin-toolbar-widget");
    if (adminToolbar) {
        adminToolbar.className = "admin-toolbar"; 
        adminToolbar.style.display = "flex";
        adminToolbar.style.flexWrap = "wrap"; 
        adminToolbar.style.flexDirection = "row"; 
        adminToolbar.style.gap = "10px";

       adminToolbar.innerHTML = `
            <button id="btn-emergency" class="admin-dashboard-btn btn-critical">🚨 Emergency Controls</button>
            <button id="btn-location-limits" class="admin-dashboard-btn btn-critical">🚦 Restriction Settings</button>
            <button id="btn-send-message" class="admin-dashboard-btn btn-critical">✉️ Send Message</button>
            
            <button id="btn-open-send-pass" class="admin-dashboard-btn btn-primary">🎫 Send Student a Pass</button>
            <button id="btn-open-proxy-setup" class="admin-dashboard-btn btn-primary">💻 Open Pass As Student</button>
            <button id="btn-open-retro-pass" class="admin-dashboard-btn btn-primary">🕰️ Log Past Pass</button>
            <button id="btn-open-admin-history" class="admin-dashboard-btn btn-primary">📜 Pass History</button>
            
            <button id="btn-open-management" class="admin-dashboard-btn btn-base">👥 Student Management</button>
            <button id="btn-open-teacher-management" class="admin-dashboard-btn btn-light">👨‍🏫 Teacher Management</button>            
            <button id="btn-open-room-assignments" class="admin-dashboard-btn btn-light">🏫 Room Assignments</button>
            
            <button id="btn-open-bell-schedule" class="admin-dashboard-btn btn-base">⏱️ Bell Schedules</button>
            <button id="btn-open-map-rooms" class="admin-dashboard-btn btn-base">🗺️ Map/Room ⚙️</button>
            <button id="btn-open-academic-cal-modal" class="admin-dashboard-btn btn-base">📅 Academic Calendar</button>
            <button id="btn-open-gcal-modal" class="admin-dashboard-btn btn-base">⚙️ Google Calendar Setup</button>
        `;
    }
    
    const teacherToolbar = document.getElementById("teacher-toolbar-widget");
    if (teacherToolbar) {
        teacherToolbar.className = "teacher-toolbar";
        teacherToolbar.innerHTML = `
            <button id="btn-open-send-pass" class="toolbar-btn" style="background-color: var(--pirate-red, #ef1a14); color: white; border: none;">🎫 Send Student a Pass</button>
            <button id="btn-open-retro-pass" class="toolbar-btn" style="background-color: var(--text-dark, #1a1a1a); color: white; border: none;">🕰️ Log Past Pass</button>
            <button id="btn-open-proxy-setup" class="toolbar-btn" style="background-color: var(--text-dark, #1a1a1a); color: white; border: none;">💻 Open Pass As Student</button>
            <button id="btn-open-room-assignments" class="toolbar-btn" style="background-color: var(--text-dark, #1a1a1a); color: white; border: none;">🏫 Room Assignments</button>
        `;
    }
}