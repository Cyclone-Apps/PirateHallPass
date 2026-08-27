// =====================================================================
// 🏫 DAILY INFO & MENU ENGINE
// FILE: public/js/modules/student-ui/ui-menus.js
// =====================================================================

window.toggleMenuDay = function() {
    window.showingTomorrow = !window.showingTomorrow;
    window.updateMenuUI();
};

window.updateMenuUI = function() {
    const displayEl = document.getElementById("active-menu-display");
    const titleEl = document.getElementById("menu-day-title");
    const btnEl = document.getElementById("btn-toggle-menu-day");
    if (!displayEl || !titleEl || !btnEl) return;

    if (window.showingTomorrow) {
        titleEl.innerText = "Tomorrow's Meals";
        btnEl.innerText = "⬅️"; 
        displayEl.innerHTML = window.menuData.tomorrow;
    } else {
        titleEl.innerText = "Today's Meals";
        btnEl.innerText = "➡️"; 
        displayEl.innerHTML = window.menuData.today;
    }
};

function parseMenuData(menuStr) {
    if (!menuStr) return "<div style='color: #666;'>Menu data unavailable.</div>";
    
    const parts = menuStr.split('<br>');
    let html = '';
    
    parts.forEach(part => {
        let cleanPart = part.trim();
        if (cleanPart.toUpperCase().startsWith('B-')) {
            html += `<div style="margin-bottom: 8px;"><strong style="color: var(--pirate-red);">Breakfast:</strong> <span style="color: black;">${cleanPart.substring(2).trim()}</span></div>`;
        } else if (cleanPart.toUpperCase().startsWith('L-')) {
            html += `<div style="margin-bottom: 8px;"><strong style="color: var(--pirate-red);">Lunch:</strong> <span style="color: black;">${cleanPart.substring(2).trim()}</span></div>`;
        } else {
            html += `<div style="margin-bottom: 8px; color: black;">${cleanPart}</div>`;
        }
    });
    return html;
}

export function initializeRotationDayEngine(db, onSnapshot, doc) {
    if (!db || !onSnapshot || !doc) return;

    onSnapshot(doc(db, "system", "daily_info"), (docSnap) => {
        const schedRotationEl = document.getElementById("schedule-rotation-display");
        const menuRotationEl = document.getElementById("menu-rotation-display");
        
        if (docSnap.exists()) {
            const data = docSnap.data();
            
            window.currentRotationDayText = data.rotationDay || "Regular Day";
            window.currentAdminAnnouncementText = data.announcements || "";
            
            const announcementContainer = document.getElementById("admin-messages-container");
            const adminWidget = document.getElementById("admin-messages-widget");
            
            if (announcementContainer && adminWidget && !adminWidget.style.background.includes("ffebee")) {
                announcementContainer.innerHTML = window.currentAdminAnnouncementText 
                    ? `<div style="padding: 5px;">${window.currentAdminAnnouncementText}</div>`
                    : `<p style="color: #888; font-style: italic; margin: 5px 0; text-align: center;">No active announcements.</p>`;
            }
            
            if (schedRotationEl) schedRotationEl.innerText = window.currentRotationDayText;
            if (menuRotationEl) menuRotationEl.innerText = window.currentRotationDayText;
            
            window.menuData.today = parseMenuData(data.lunchMenu);
            window.menuData.tomorrow = parseMenuData(data.tomorrowMenu);
            
        } else {
            window.currentRotationDayText = "Regular Schedule";
            if (schedRotationEl) schedRotationEl.innerText = window.currentRotationDayText;
            if (menuRotationEl) menuRotationEl.innerText = window.currentRotationDayText;
            window.menuData.today = "<div style='color: #666;'>Menu data unavailable.</div>";
            window.menuData.tomorrow = "<div style='color: #666;'>Menu data unavailable.</div>";
        }
        
        if (typeof window.updateMenuUI === "function") window.updateMenuUI();
        if (typeof window.updateEmergencyUI === "function") window.updateEmergencyUI();
    });
}