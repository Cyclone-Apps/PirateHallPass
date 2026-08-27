// =====================================================================
// 🏫 SIDEBAR & SCHEDULE WIDGETS
// FILE: public/js/modules/student-ui/ui-sidebar.js
// =====================================================================
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../../firebase-config.js";

export function renderStudentSidebar(studentProfile = null) {
    window.currentStudentProfile = studentProfile; 
    
    const container = document.getElementById("kiosk-sidebar-widget");
    if (!container) return;

    container.innerHTML = `
        <fieldset id="admin-messages-widget" style="border: 2px solid var(--pirate-silver); border-radius: 8px; padding: 5px 15px 10px 15px; margin-bottom: 8px; background: white; box-shadow: 0 2px 4px rgba(0,0,0,0.05); position: relative; box-sizing: border-box; transition: all 0.3s ease;">
            <legend style="font-weight: bold; color: #444; padding: 0 8px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.5px; margin-left: 8px;">📢 Message Center</legend>
            <div id="admin-messages-container" style="font-size: 0.95rem; color: #444; line-height: 1.4; margin-top: 5px;">
                ${window.currentAdminAnnouncementText ? `<div style="padding: 5px;">${window.currentAdminAnnouncementText}</div>` : "<p style='color: #888; font-style: italic; margin: 5px 0; text-align: center;'>Loading announcements...</p>"}
            </div>
        </fieldset>

        <fieldset style="border: 2px solid var(--pirate-silver); border-radius: 8px; padding: 15px; margin-bottom: 15px; background: white; box-shadow: 0 2px 4px rgba(0,0,0,0.05); position: relative; box-sizing: border-box;">
            <legend style="font-weight: bold; color: #444; padding: 0 8px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.5px; margin-left: 8px;">Schedule</legend>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #f0f0f0;">
                <span id="schedule-rotation-display" style="color: var(--pirate-red); font-size: 1.25rem; font-weight: 900; letter-spacing: 0.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                    ${window.currentRotationDayText} <span id="sidebar-schedule-indicator" style="font-size: 0.7em; color: #666; font-weight: normal; margin-left: 5px;"></span>
                </span>
                <button id="btn-open-full-schedule" style="background: white; border: 1px solid #ced4da; border-radius: 4px; padding: 4px 8px; font-size: 1.1rem; cursor: pointer; transition: 0.2s;" title="View Full Schedule" onmouseover="this.style.background='#f8f9fa'" onmouseout="this.style.background='white'">📅</button>
            </div>
            <div id="dynamic-schedule-container" style="margin-top: 5px;">
                <p style="color: #888; font-size: 0.85rem; text-align: center; margin: 5px 0; font-style: italic;">Syncing clock...</p>
            </div>
        </fieldset>

        <fieldset style="border: 2px solid var(--pirate-silver); border-radius: 8px; padding: 15px; background: white; box-shadow: 0 2px 4px rgba(0,0,0,0.05); position: relative; box-sizing: border-box;">
            <legend style="font-weight: bold; color: #444; padding: 0 8px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.5px; margin-left: 8px;">🍽️ Menus</legend>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #f0f0f0;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span id="menu-day-title" style="color: #333; font-size: 1.15rem; font-weight: bold; white-space: nowrap;">
                        ${window.showingTomorrow ? "Tomorrow's Meals" : "Today's Meals"}
                    </span>
                    <button id="btn-toggle-menu-day" onclick="window.toggleMenuDay()" style="background: none; border: none; cursor: pointer; font-size: 1.1rem; padding: 0; line-height: 1; transition: 0.2s;" title="Toggle Day">${window.showingTomorrow ? "⬅️" : "➡️"}</button>
                </div>
                <a href="https://calendar.google.com/calendar/embed?src=postville.k12.ia.us_500jtlgkca5rfjv1qq310d7c2o%40group.calendar.google.com&ctz=America%2FChicago" target="_blank" style="text-decoration: none; display: flex;">
                    <button style="background: white; border: 1px solid #ced4da; border-radius: 4px; padding: 4px 8px; font-size: 1.1rem; cursor: pointer; transition: 0.2s;" title="View Full Menu Calendar" onmouseover="this.style.background='#f8f9fa'" onmouseout="this.style.background='white'">📅</button>
                </a>
            </div>
            <div id="active-menu-display" style="font-size: 0.9rem; line-height: 1.4; background: #f8f9fa; padding: 10px; border-radius: 4px; border-left: 3px solid var(--pirate-red);">
                ${window.showingTomorrow ? window.menuData.tomorrow : window.menuData.today}
            </div>
        </fieldset>
    `;

    (async () => {
        try {
            const today = new Date();
            const offset = today.getTimezoneOffset() * 60000;
            const localISODate = (new Date(today - offset)).toISOString().split('T')[0];
            
            const [calSnap, bellSnap] = await Promise.all([
                getDoc(doc(db, "system", "calendar")),
                getDoc(doc(db, "settings", "bellSchedules"))
            ]);
            
            let uiDayType = "Regular"; 
            let dbLookupType = "Regular"; 

            if (calSnap.exists()) {
                const dbDayCode = calSnap.data()[localISODate];
                
                if (dbDayCode === "E") { uiDayType = "Early Out"; dbLookupType = "Early Out"; } 
                else if (dbDayCode === "L") { uiDayType = "Late Start"; dbLookupType = "Late Start"; } 
                else if (dbDayCode === "F") { uiDayType = "Regular"; dbLookupType = "Regular"; } 
                else if (window.currentDayScheduleType || (window.sysInfo && window.sysInfo.scheduleType)) {
                    const fallback = window.currentDayScheduleType || window.sysInfo.scheduleType;
                    if (fallback.includes("Early")) { uiDayType = "Early Out"; dbLookupType = "Early Out"; }
                    else if (fallback.includes("Late")) { uiDayType = "Late Start"; dbLookupType = "Late Start"; }
                }
            }

            if (bellSnap.exists()) {
                const allBells = bellSnap.data();
                if (allBells[dbLookupType]) {
                    window.activeBellSchedule = allBells[dbLookupType];
                    if (window.timeMetrics) {
                        window.timeMetrics.schedule = allBells[dbLookupType];
                        window.timeMetrics.scheduleName = uiDayType;
                    }
                }
            }

            const indicator = document.getElementById("sidebar-schedule-indicator");
            if (indicator) {
                indicator.innerText = `(${uiDayType} Schedule)`;
            }
        } catch (e) {
            console.warn("❌ Could not fetch DB calendar/bells for sidebar:", e);
        }
    })();

    document.getElementById("btn-open-full-schedule").addEventListener("click", () => {
        if (window.openSchedulePopup) {
            window.openSchedulePopup(studentProfile);
        } else {
            console.error("⚠️ Schedule pop-up module not loaded!");
        }
    });

    if (typeof window.updateEmergencyUI === "function") window.updateEmergencyUI();
}

window.updateStudentScheduleWidget = function(timeMetrics) {
    const container = document.getElementById("dynamic-schedule-container");
    if (!container) return;

    const profile = window.currentStudentProfile;
    if (!profile || !profile.schedule) {
        container.innerHTML = `<p style="color: #666; font-size: 0.85rem; text-align: center; margin: 5px 0;">Schedule unavailable.</p>`;
        return;
    }

    const widgetData = window.ScheduleUtils.getWidgetData(timeMetrics, profile);
    const activeData = widgetData.current || widgetData.next;
    
    if (activeData) {
        window.currentRoom = activeData.room || "Unknown";
        window.currentOriginTeacher = activeData.teacher || "Unknown";
        window.currentPeriod = widgetData.currentBasePeriod || "Unknown";
    }

    const buildRow = (title, dataObj, bgColor, titleColor, borderColor) => {
        if (!dataObj) return "";
        let displayPeriod = String(dataObj.label).replace(/Period /gi, "").replace(/ Class/gi, "");
        if (dataObj.className.includes("Lunch")) displayPeriod = displayPeriod.replace(" Lunch", "") || "🍔";

        return `
            <div style="margin-bottom: 10px;">
                <div style="font-size: 0.75rem; color: ${titleColor}; font-weight: bold; text-transform: uppercase; margin-bottom: 3px;">📌 ${title}</div>
                <div style="background: ${bgColor}; border-left: 4px solid ${borderColor}; padding: 10px; border-radius: 4px; display: flex; align-items: center; line-height: 1.4;">
                    <div style="width: 45px; font-weight: bold; color: #ef1a14; font-size: 1.1rem; text-align: center;">${displayPeriod}</div>
                    <div style="flex: 1; padding-left: 10px; border-left: 1px solid rgba(0,0,0,0.1);">
                        <div style="font-weight: 600; font-size: 1.05rem; color: #111;">${dataObj.className}</div>
                        <div style="font-size: 0.85rem; color: #444; margin-top: 3px;">
                            <span>🕒 ${dataObj.timeString || "Time varies"}</span> &nbsp;|&nbsp; 
                            <span>🚪 ${dataObj.room || "TBA"}</span> &nbsp;|&nbsp; 
                            <span>👤 ${dataObj.teacher}</span>
                        </div>
                    </div>
                </div>
            </div>`;
    };

    let html = '';
    if (widgetData.current) html += buildRow("CURRENT", widgetData.current, "#eaeaea", "#ef1a14", "#ef1a14");
    if (widgetData.next) html += buildRow("NEXT", widgetData.next, "#f7f7f7", "#ff7961", "#ff7961");

    if (!html) html = `<p style="color: #777; font-style: italic; font-size: 0.85rem; margin: 5px 0; text-align: center;">Outside active schedule.</p>`;
    
    container.innerHTML = html;
};

export function renderRecentTravelsSidebar(recentTravels) {
    const container = document.getElementById("kiosk-sidebar-widget");
    if (!container) return;

    let historyHTML = recentTravels.map(t => 
        `<div style="background: white; padding: 15px; border-radius: 8px; margin-bottom: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
            <strong style="font-size: 1.2rem; color: #333;">${t.destination}</strong><br>
            <span style="color: #666; font-size: 0.9rem;">🕒 ${t.time}</span>
        </div>`
    ).join("");

    container.innerHTML = `
        <div style="background: #fff3cd; border: 2px solid #ffeeba; padding: 20px; border-radius: var(--radius); height: 100%;">
            <h2 style="color: #856404; margin-top: 0; border-bottom: 2px solid #ffeeba; padding-bottom: 10px;">⚠️ Recent Travels (Past 2 Hrs)</h2>
            <div style="margin-top: 15px;">${historyHTML}</div>
        </div>
    `;
}