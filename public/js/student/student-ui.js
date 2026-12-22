// =====================================================================
// 🎨 STUDENT UI HTML STRUCTURE
// FILE: public/js/student/student-ui.js
// =====================================================================

import { loadDailyPassHistory } from "./daily-passes.js";

/**
 * Renders the global header banner with the logo, clock, and user details.
 */
export function renderStudentHeader(currentUser) {
    const header = document.getElementById("global-header");
    if (!header) return;

    // Remove any leftover inline styles so your CSS file can take full control
    header.removeAttribute("style");

    header.innerHTML = `
        <!-- LEFT: Logo & Title (Uses .header-logo container) -->
        <div class="header-logo">
            <!-- 🛑 Fixed Class: Now uses .school-logo to lock height to 40px -->
            <img src="./logo.png" alt="Pirate Logo" class="school-logo">
            
            <h1 style="margin: 0; font-size: 1.5rem; display: flex; align-items: center; gap: 10px;">
                Pirate Hall Pass
                <span style="background: #eee; color: #333; font-size: 0.75rem; padding: 4px 8px; border-radius: 4px; font-weight: bold; border: 1px solid #ccc;">Student</span>
            </h1>
        </div>

        <!-- CENTER: Clock Container -->
        <div id="header-clock" style="text-align: center; line-height: 1.1;">
            <div id="header-date" style="font-size: 0.85rem; font-weight: bold;">Loading Date...</div>
            <div id="header-time" style="font-size: 1.4rem; font-weight: 900;">--:--:--</div>
        </div>

        <!-- RIGHT: User Info & Controls (Uses .header-user container) -->
        <div class="header-user">
            <span style="font-weight: 500; font-size: 1rem;">${currentUser.displayName}</span>
            <button id="btn-logout" class="btn-secondary" style="background: #e0e0e0; color: #333; padding: 6px 14px; border-radius: 6px; border: 1px solid #999; cursor: pointer; font-weight: bold; font-size: 0.9rem;">
                Logout
            </button>
            <button id="btn-settings" class="icon-btn" style="background: none; border: none; font-size: 1.5rem; cursor: pointer; color: white;">⚙️</button>
        </div>
    `;

    // Hook up the live clock (Restored from your earlier code)
    setInterval(() => {
        const now = new Date();
        const dateEl = document.getElementById("header-date");
        const timeEl = document.getElementById("header-time");
        
        if (dateEl) {
            dateEl.innerText = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
        }
        if (timeEl) {
            timeEl.innerText = now.toLocaleTimeString('en-US');
        }
    }, 1000);

    // Attach the Logout Listener
    document.getElementById("btn-logout").addEventListener("click", () => {
        if (window.handleLogout) {
            window.handleLogout();
        } else {
            console.warn("Logout function not found!");
        }
    });
}

export function renderStudentDashboard(currentUser) {
    const mainWidget = document.getElementById("kiosk-main-widget");
    if (!mainWidget) return;
    
    mainWidget.innerHTML = `
        <!-- 🌟 Locked the outer grid to exactly 100% height and disabled scrolling -->
        <div class="student-dashboard-grid" style="display: flex; gap: 30px; width: 100%; height: 100%; max-height: calc(100vh - 85px); box-sizing: border-box; overflow: hidden;">
            
            <!-- ========================================== -->
            <!-- LEFT COLUMN: Pass Flow & Info Widgets (65%)-->
            <!-- ========================================== -->
            <!-- 🌟 Locked left column height to 100% -->
            <div class="dashboard-col-left" style="flex: 0 0 65%; display: flex; flex-direction: column; height: 100%; min-height: 0; padding-top: 10px;">
                
                <div style="flex-shrink: 0;">
                    <h2 style="color: var(--pirate-red); margin-top: 0; font-size: 2.2rem; margin-bottom: 5px;">Request a Hall Pass</h2>
                    <p style="color: #666; font-size: 1.1rem; margin-top: 0;">Select your starting location and your destination.</p>
                </div>
                
                <!-- 🌟 THE MAGIC SKELETON: Row 1 absorbs space (minmax), Row 2 is rigidly locked to 130px -->
                <div id="pass-creation-flow" style="display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: minmax(0, 1fr) 130px; gap: 15px; flex-grow: 1; min-height: 0; margin-top: 5px;">
                    
                    <!-- BIG START BUTTON -->
                    <div id="start-pass-container" style="grid-column: span 2; display: flex; justify-content: center; align-items: center; padding: 40px 20px; background: #fff; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); border: 2px dashed #ccc;">
                        <button id="btn-start-new-pass" style="
                            background: var(--pirate-red, #c62828); color: white; border: none; 
                            padding: 25px 60px; font-size: 2rem; font-weight: bold; border-radius: 50px; 
                            cursor: pointer; box-shadow: 0 8px 20px rgba(198, 40, 40, 0.4); 
                            transition: transform 0.1s, box-shadow 0.1s;
                        " onmousedown="this.style.transform='scale(0.97)'" onmouseup="this.style.transform='scale(1)'">
                            🚀 Start A New Pass
                        </button>
                    </div>

                    <!-- Row 1, Col 1: Origin (Hidden initially) -->
                    <!-- 🌟 Switched to Flexbox Column so internal buttons can squeeze -->
                    <div id="origin-selection" style="display: none; background: #fff; padding: 15px 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); border-top: 4px solid var(--pirate-red); flex-direction: column; min-height: 0;">
                        <h3 style="margin-top: 0; border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 10px; font-size: 1.15rem; flex-shrink: 0; display: flex; justify-content: space-between; align-items: center;">
                            <span>📍 Starting From...</span>
                            <span id="header-selected-origin" style="color: #4285f4; font-size: 1rem; font-weight: bold; text-align: right;"></span>
                        </h3>
                        <div class="category-grid" id="origin-categories" style="display: grid; grid-template-columns: 1fr; gap: 8px; flex-grow: 1; overflow-y: auto;">
                            <div style="color: #999; font-style: italic;">Loading categories...</div>
                        </div>
                    </div>

                    <!-- Row 1, Col 2: Destination (Hidden initially) -->
                    <!-- 🌟 Switched to Flexbox Column -->
                    <div id="destination-selection" style="display: none; background: #fff; padding: 15px 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); border-top: 4px solid #333; flex-direction: column; min-height: 0;">
                        <h3 style="margin-top: 0; border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 10px; font-size: 1.15rem; flex-shrink: 0; display: flex; justify-content: space-between; align-items: center;">
                            <span>🎯 Going To...</span>
                            <span id="header-selected-destination" style="color: #4285f4; font-size: 1rem; font-weight: bold; text-align: right;"></span>
                        </h3>
                        <div class="category-grid" id="destination-categories" style="display: grid; grid-template-columns: 1fr; gap: 8px; flex-grow: 1; overflow-y: auto;">
                            <div style="color: #999; font-style: italic;">Loading categories...</div>
                        </div>
                    </div>

                    <!-- Row 2, Col 1: Rotation Day -->
                    <fieldset style="border: 1px solid #ddd; border-radius: 8px; padding: 10px 15px; background: #fff; margin: 0; display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow: hidden;">
                        <legend style="color: #666; font-weight: 700; font-size: 0.85rem; padding: 0 10px; letter-spacing: 0.5px;">📅 ROTATION DAY</legend>
                        <div style="flex-grow: 1; display: flex; justify-content: center; align-items: center; width: 100%;">
                            <strong id="schedule-rotation-display" style="color: var(--pirate-red); font-size: 3rem; line-height: 1;">Loading...</strong>
                        </div>
                    </fieldset>

                    <!-- Row 2, Col 2: Menus -->
                    <!-- 🌟 Menu font size and line height reduced slightly to guarantee Tomorrow fits -->
                    <fieldset style="border: 1px solid #ddd; border-radius: 8px; padding: 10px 15px; background: #fff; margin: 0; display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow: hidden;">
                        <legend style="color: #666; font-weight: 700; font-size: 0.85rem; padding: 0 10px; letter-spacing: 0.5px;">🍔 MENU</legend>
                        
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; flex-shrink: 0;">
                            <div style="display: flex; align-items: center; gap: 5px;">
                                <strong id="menu-day-title" style="font-size: 1rem; margin: 0;">Today's Meals</strong>
                                <button id="btn-toggle-menu-day" onclick="window.toggleMenuDay()" style="background: none; border: none; cursor: pointer; font-size: 1.1rem; padding: 0 5px; margin: 0; display: flex; align-items: center;">➡️</button>
                            </div>
                            <a href="https://calendar.google.com/calendar/u/0/embed?src=postville.k12.ia.us_500jtlgkca5rfjv1qq310d7c2o@group.calendar.google.com&ctz=America/Chicago" target="_blank" style="text-decoration: none; font-size: 1.1rem; display: flex; align-items: center;" title="View Calendar">
                                📅
                            </a>
                        </div>

                        <div id="active-menu-display" style="flex-grow: 1; display: flex; flex-direction: column; justify-content: flex-start; font-size: 0.85rem; line-height: 1.2; overflow-y: auto;">
                            <div style="color: #666;">Loading...</div>
                        </div>
                    </fieldset>

                </div>
            </div>

            <!-- ========================================== -->
            <!-- RIGHT COLUMN: Today's Passes (35%)         -->
            <!-- ========================================== -->
            <div class="dashboard-col-right" style="flex: 0 0 calc(35% - 30px); display: flex; flex-direction: column; height: 100%; min-height: 0; padding-top: 10px;">
                
                <fieldset style="border: 1px solid #ddd; border-radius: 8px; padding: 15px; background: #fff; margin: 0; flex-grow: 1; display: flex; flex-direction: column; min-height: 0;">
                    <legend style="color: #666; font-weight: 700; font-size: 0.85rem; padding: 0 10px; letter-spacing: 0.5px;">🎫 TODAY'S PASSES</legend>
                    
                    <!-- 🌟 FIX: Added flex-direction: column and justify-content: flex-start so passes stack vertically -->
                    <div id="daily-pass-history-list" style="flex-grow: 1; display: flex; flex-direction: column; justify-content: flex-start; gap: 10px; overflow-y: auto; padding-right: 5px;">
                        
                        <!-- 🌟 FIX: Added margin: auto to keep the empty text centered when no passes exist -->
                        <p style="color: #aaa; font-style: italic; margin: auto; text-align: center;">No passes used yet today.</p>
                        
                    </div>
                </fieldset>

            </div>
        </div>
    `;

    // Attach the event listener to the Big Button
    const startBtn = document.getElementById("btn-start-new-pass");
    if (startBtn) {
        startBtn.addEventListener("click", () => {
            // Instantly bypass checks and reveal the selection grids
            document.getElementById("start-pass-container").style.display = "none";
            document.getElementById("origin-selection").style.display = "flex";
            document.getElementById("destination-selection").style.display = "flex";
            
            window.StudentHub.renderLocationCategories();
        });
    }

    // 🌟 ADD THIS HERE: Fire the single database query to load history when the dashboard boots up
    loadDailyPassHistory(currentUser);
} // <--- This should be the final closing bracket of renderStudentDashboard