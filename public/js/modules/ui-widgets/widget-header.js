// =====================================================================
// 🧭 GLOBAL HEADER, LIVE CLOCK & ROLE TOOLBAR RIBBONS
// FILE: public/js/modules/ui-widgets/widget-header.js
// =====================================================================
// Renders the top navigation bar, spoof-aware live clock, logout/OTA
// controls, and Admin/Teacher action button toolbars.
// =====================================================================
import { handleLogout } from "../auth-roles.js";
import { initOTAUpdater, openOTAModal } from "../../features/f-ota-updater.js";
import { getAdjustedNow, isTimeSpoofed } from "../time-engine.js";

/**
 * Starts (or restarts) the 1-second live clock inside the global header.
 */
function startLiveClock() {
    const dateEl = document.getElementById("clock-date");
    const timeEl = document.getElementById("clock-time");

    if (!dateEl || !timeEl) return;

    function updateClock() {
        const now = getAdjustedNow();
        const spoofed = isTimeSpoofed();

        const dateOptions = { weekday: "long", year: "numeric", month: "short", day: "numeric" };
        let dateStr = now.toLocaleDateString("en-US", dateOptions);

        if (spoofed) {
            dateStr += ` <span style="color: #ffeb3b; font-weight: 900; margin-left: 5px;">(Spoofed)</span>`;
        }
        dateEl.innerHTML = dateStr;

        const timeOptions = { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true };
        timeEl.innerText = now.toLocaleTimeString("en-US", timeOptions);
    }

    updateClock();
    if (window.liveClockInterval) clearInterval(window.liveClockInterval);
    window.liveClockInterval = setInterval(updateClock, 1000);
}

/**
 * Renders the global navigation bar and role-specific toolbar widgets.
 */
export function renderHeader(user, role) {
    const headerContainer = document.getElementById("global-header");
    if (!headerContainer) return;

    const displayRole = role.charAt(0).toUpperCase() + role.slice(1);

    // 1. Global Navigation Header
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

    startLiveClock();

    const btnLogout = document.getElementById("btn-logout");
    if (btnLogout) btnLogout.addEventListener("click", handleLogout);

    initOTAUpdater();

    const btnOTA = document.getElementById("btn-open-ota");
    if (btnOTA) btnOTA.addEventListener("click", openOTAModal);

    // 2. Dynamic Admin Toolbar Ribbon
    const adminToolbar = document.getElementById("admin-toolbar-widget");
    if (adminToolbar) {
        adminToolbar.className = "admin-toolbar";
        adminToolbar.style.display = "flex";
        adminToolbar.style.flexWrap = "wrap";
        adminToolbar.style.flexDirection = "row";
        adminToolbar.style.gap = "10px";

        adminToolbar.innerHTML = `
            <button id="btn-location-limits" class="admin-dashboard-btn btn-critical">🚦 Restriction Settings</button>
            
            <button id="btn-open-proxy-setup" class="admin-dashboard-btn btn-primary">💻 Open Pass As Student</button>
            <button id="btn-open-retro-pass" class="admin-dashboard-btn btn-primary">🕰️ Log Past Pass</button>
            <button id="btn-open-admin-history" class="admin-dashboard-btn btn-primary">📜 Pass History</button>
            
            <button id="btn-open-management" class="admin-dashboard-btn btn-base">👥 Student Management</button>
            <button id="btn-open-teacher-management" class="admin-dashboard-btn btn-light">👨‍🏫 Teacher Management</button>

            <div style="flex-basis: 100%; width: 100%; margin-top: 4px; border: 1px solid #d1d5db; border-radius: 8px; background: #f8fafc; overflow: hidden;">
                <button
                    id="btn-toggle-future-features"
                    type="button"
                    aria-expanded="false"
                    style="width: 100%; padding: 8px 14px; background: #f1f5f9; border: none; color: #475569; font-size: 0.9rem; font-weight: 700; cursor: pointer; display: flex; justify-content: space-between; align-items: center;"
                >
                    <span>🚧 Future Features (8)</span>
                    <span id="future-features-arrow">🔽</span>
                </button>
                <div
                    id="admin-future-features-panel"
                    style="display: none; flex-wrap: wrap; gap: 10px; padding: 12px; border-top: 1px solid #e2e8f0; background: #ffffff;"
                >
                    <button id="btn-emergency" class="admin-dashboard-btn btn-critical">🚨 Emergency Controls</button>
                    <button id="btn-send-message" class="admin-dashboard-btn btn-critical">✉️ Send Message</button>
                    <button id="btn-open-send-pass" class="admin-dashboard-btn btn-primary">🎫 Send Student a Pass</button>
                    <button id="btn-open-room-assignments" class="admin-dashboard-btn btn-light">🏫 Room Assignments</button>
                    <button id="btn-open-bell-schedule" class="admin-dashboard-btn btn-base">⏱️ Bell Schedules</button>
                    <button id="btn-open-map-rooms" class="admin-dashboard-btn btn-base">🗺️ Map/Room ⚙️</button>
                    <button id="btn-open-academic-cal-modal" class="admin-dashboard-btn btn-base">📅 Academic Calendar</button>
                    <button id="btn-open-gcal-modal" class="admin-dashboard-btn btn-base">⚙️ Google Calendar Setup</button>
                </div>
            </div>
        `;

        const toggleBtn = document.getElementById("btn-toggle-future-features");
        const futurePanel = document.getElementById("admin-future-features-panel");
        const arrowEl = document.getElementById("future-features-arrow");
        if (toggleBtn && futurePanel) {
            toggleBtn.addEventListener("click", () => {
                const isClosed = futurePanel.style.display === "none";
                futurePanel.style.display = isClosed ? "flex" : "none";
                toggleBtn.setAttribute("aria-expanded", String(isClosed));
                if (arrowEl) arrowEl.textContent = isClosed ? "🔼" : "🔽";
            });
        }
    }

    // 3. Dynamic Teacher Toolbar Ribbon
    const teacherToolbar = document.getElementById("teacher-toolbar-widget");
    if (teacherToolbar) {
        teacherToolbar.className = "teacher-toolbar";
        teacherToolbar.innerHTML = `
            <!-- Temporarily hidden for future use
            <button id="btn-open-send-pass" class="toolbar-btn" style="background-color: var(--pirate-red, #ef1a14); color: white; border: none;">🎫 Send Student a Pass</button>
            -->
            <button id="btn-open-retro-pass" class="toolbar-btn" style="background-color: var(--text-dark, #1a1a1a); color: white; border: none;">🕰️ Log Past Pass</button>
            <button id="btn-open-proxy-setup" class="toolbar-btn" style="background-color: var(--text-dark, #1a1a1a); color: white; border: none;">💻 Open Pass As Student</button>
            <!-- Temporarily hidden for future use
            <button id="btn-open-room-assignments" class="toolbar-btn" style="background-color: var(--text-dark, #1a1a1a); color: white; border: none;">🏫 Room Assignments</button>
            -->
        `;
    }
}