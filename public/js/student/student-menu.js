// =====================================================================
// 🏫 DAILY INFO & MENU ENGINE
// FILE: public/js/student/student-menu.js
// =====================================================================

import { db } from "../firebase-config.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Attach global toggle state and function so the HTML button can trigger it
window.showingTomorrow = window.showingTomorrow || false;
window.menuData = window.menuData || { today: "🔄 Loading...", tomorrow: "🔄 Loading..." };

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

/**
 * Helper function to style B- (Breakfast) and L- (Lunch) tags.
 */
function parseMenuData(menuStr) {
    if (!menuStr) return "<div style='color: #666;'>Menu data unavailable.</div>";
    
    const parts = menuStr.split('<br>');
    let html = '';
    
    parts.forEach(part => {
        let cleanPart = part.trim();
        // Skip empty lines to prevent awkward spacing
        if (!cleanPart) return; 
        
        if (cleanPart.toUpperCase().startsWith('B-')) {
            html += `<div style="margin-bottom: 4px;"><strong style="color: var(--pirate-red);">Breakfast:</strong> <span style="color: black;">${cleanPart.substring(2).trim()}</span></div>`;
        } else if (cleanPart.toUpperCase().startsWith('L-')) {
            html += `<div style="margin-bottom: 4px;"><strong style="color: var(--pirate-red);">Lunch:</strong> <span style="color: black;">${cleanPart.substring(2).trim()}</span></div>`;
        } else {
            html += `<div style="margin-bottom: 4px; color: black;">${cleanPart}</div>`;
        }
    });
    return html;
}

/**
 * Initializes the real-time listener for the school's daily_info document.
 */
export function initializeRotationDayEngine() {
    console.log("🔄 [MENU ENGINE] Starting real-time listener for Daily Info...");
    
    onSnapshot(doc(db, "system", "daily_info"), (docSnap) => {
        const schedRotationEl = document.getElementById("schedule-rotation-display");
        
        if (docSnap.exists()) {
            const data = docSnap.data();
            
            window.currentRotationDayText = data.rotationDay || "Regular Day";
            window.currentAdminAnnouncementText = data.announcements || "";
            
            if (schedRotationEl) schedRotationEl.innerText = window.currentRotationDayText;
            
            window.menuData.today = parseMenuData(data.lunchMenu);
            window.menuData.tomorrow = parseMenuData(data.tomorrowMenu);
            
        } else {
            window.currentRotationDayText = "Regular Schedule";
            if (schedRotationEl) schedRotationEl.innerText = window.currentRotationDayText;
            window.menuData.today = "<div style='color: #666;'>Menu data unavailable.</div>";
            window.menuData.tomorrow = "<div style='color: #666;'>Menu data unavailable.</div>";
        }
        
        if (typeof window.updateMenuUI === "function") window.updateMenuUI();
    });
}