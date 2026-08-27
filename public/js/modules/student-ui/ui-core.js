// =====================================================================
// 🏫 CORE UI ELEMENTS
// FILE: public/js/modules/student-ui/ui-core.js
// =====================================================================
import { schoolMapSVG } from "../../map.js";

export function renderStudentIdleScreen() {
    const container = document.getElementById("kiosk-main-widget");
    if (!container) return;
    
    container.style.backgroundColor = ""; 

    let displayName = "Pirate";
    if (window.currentUser && window.currentUser.displayName) {
        displayName = window.currentUser.displayName;
    }

    const isLockedDown = window.currentLoudLockdown === true;

    // Draw the buttons side-by-side using Flexbox
    let buttonHTML = isLockedDown 
        ? `<div style="display: flex; gap: 10px; width: 100%;">
               <button id="btn-open-map" class="primary-btn" style="flex: 1; font-size: 1.2rem; padding: 15px; background-color: #c62828; cursor: not-allowed; opacity: 0.8;" disabled>
                   🛑 Map Locked
               </button>
               <button id="btn-open-staff" class="primary-btn" style="flex: 1; font-size: 1.2rem; padding: 15px; background-color: #c62828; cursor: not-allowed; opacity: 0.8;" disabled>
                   🛑 Staff Locked
               </button>
           </div>`
        : `<div style="display: flex; gap: 10px; width: 100%;">
               <button id="btn-open-map" class="primary-btn" style="flex: 1; font-size: 1.2rem; padding: 15px;">
                   🗺️ Map
               </button>
               <button id="btn-open-staff" class="primary-btn" style="flex: 1; font-size: 1.2rem; padding: 15px;">
                   👨‍🏫 Select Staff
               </button>
           </div>`;

    container.innerHTML = `
        <div class="kiosk-card">
            <h1 style="color: var(--pirate-red); font-size: 2.5rem; margin-bottom: 10px;">Where to, ${displayName}?</h1>
            <p style="color: #666; margin-bottom: 30px;">Select a destination to request a hall pass.</p>
            ${buttonHTML}
            <p style="margin-top: 20px; font-size: 0.9rem; color: #888;">Your teacher must approve the request before you leave.</p>
            <div id="sync-status-indicator" style="text-align: left; font-size: 1rem; margin-top: 10px; display: flex; align-items: center; gap: 4px; min-height: 24px;" title="Background Data Sync Status"></div>
        </div>
    `;
    
    if (typeof window.updateEmergencyUI === "function") {
        window.updateEmergencyUI();
    }
}

export function renderMapModal() {
    const container = document.getElementById("map-modal-container");
    if (!container) return;

    container.innerHTML = `
        <div id="map-modal" class="hidden">
            <div class="map-header">
                <h2 style="margin: 0; color: var(--pirate-red);">Select Destination</h2>
                <span class="close-modal" id="close-map-modal" style="cursor: pointer; font-size: 1.5rem; font-weight: bold;">✖</span>
            </div>
            <div class="map-viewport">
                <div class="map-canvas-container">
                    ${schoolMapSVG}
                </div>
            </div>
            <div style="padding: 20px; background: white; text-align: center; border-top: 2px solid var(--pirate-silver); display: flex; flex-direction: column; align-items: center; gap: 15px;">
                <p id="selected-room-label" style="font-size: 1.3rem; font-weight: bold; margin: 0; color: #333;">Select a room on the map</p>
                <button id="btn-confirm-destination" class="primary-btn" style="padding: 15px 30px; font-size: 1.1rem;" disabled>Confirm Destination</button>
            </div>
        </div>
    `;
}

export function renderStaffModal() {
    const container = document.getElementById("staff-modal-container");
    if (!container) return;

    container.innerHTML = `
        <div id="staff-modal" style="display: none; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.6); z-index: 9999; align-items: center; justify-content: center;">
            <div style="background: white; border-radius: 12px; width: 90%; max-width: 450px; box-shadow: 0 10px 25px rgba(0,0,0,0.4); display: flex; flex-direction: column;">
                <div class="map-header" style="display: flex; justify-content: space-between; align-items: center; padding: 15px 20px; background: #f5f5f5; border-bottom: 2px solid var(--pirate-silver, #ccc); border-radius: 12px 12px 0 0;">
                    <h2 style="margin: 0; color: var(--pirate-red, #c62828); font-size: 1.5rem;">Select Staff Member</h2>
                    <span class="close-modal" id="close-staff-modal" style="cursor: pointer; font-size: 1.5rem; font-weight: bold; color: #555;">✖</span>
                </div>
                <div style="padding: 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 15px;">
                    <input type="text" id="staff-search-input" autocomplete="off" placeholder="Start typing to filter names..." style="width: 100%; max-width: 350px; padding: 12px; font-size: 1.1rem; border: 2px solid var(--pirate-silver, #ccc); border-radius: 8px; outline: none; box-sizing: border-box;">
                    <div id="staff-custom-list" style="width: 100%; max-width: 350px; height: 200px; overflow-y: auto; border: 2px solid var(--pirate-silver, #ccc); border-radius: 8px; background: white; text-align: left; padding: 5px; box-sizing: border-box; display: flex; flex-direction: column; gap: 2px;">
                    </div>
                    <button id="btn-confirm-staff-destination" class="primary-btn" style="padding: 12px 30px; font-size: 1.1rem; border-radius: 8px; width: 100%; max-width: 350px; margin-top: 5px;" disabled>
                        Confirm Destination
                    </button>
                </div>
            </div>
        </div>
    `;
}