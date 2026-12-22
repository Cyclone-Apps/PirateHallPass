// public/js/main-student/sleep-engine.js

import { activeStudentPassListener } from '../modules/pass-engine.js'; 
import { stopMessageCenterListeners } from './message-center.js';

let idleTimer;
const IDLE_TIMEOUT_MS = 9 * 60 * 1000; // 9 minutes in milliseconds

/**
 * 🌙 Activates Sleep Mode: shuts down Firebase listeners and displays an overlay
 */
export function putAppToSleep() {
    // 🛑 The "Active Pass" Bouncer
    // Using querySelector to find the class from student-ui.js
    const activePassUI = document.querySelector(".active-pass-container"); 
    if (activePassUI && !activePassUI.classList.contains("hidden")) {
        console.log("🛡️ SLEEP MODE BLOCKED: Student has an active pass!");
        resetIdleTimer(); // Reset the clock and let them keep walking
        return; 
    }

    console.log("🌙 SLEEP MODE: 9 minutes of inactivity reached. Shutting down database connections.");

    // 1. Sever the Firebase connection to stop data drain
    if (typeof activeStudentPassListener === 'function') {
        activeStudentPassListener();
    }

    stopMessageCenterListeners();

    // 2. Build the Sleep Screen Overlay
    const overlay = document.createElement("div");
    overlay.id = "sleep-mode-overlay";
    overlay.style.cssText = `
        position: fixed; 
        top: 0; left: 0; 
        width: 100vw; height: 100vh; 
        background: rgba(15, 23, 42, 0.95); 
        z-index: 99999; 
        display: flex; 
        flex-direction: column; 
        justify-content: center; 
        align-items: center;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
    `;
    
    overlay.innerHTML = `
        <div style="text-align: center; padding: 40px;">
            <h1 style="color: white; font-size: 4rem; margin-bottom: 20px;">💤</h1>
            <h2 style="color: white; font-size: 2rem; margin-bottom: 10px; font-weight: bold;">App Paused</h2>
            <p style="color: #cbd5e1; font-size: 1.2rem; margin-bottom: 40px;">Your session went to sleep to save battery.</p>
            <button id="btn-wake-up" style="
                background: #3b82f6; 
                color: white; 
                border: none; 
                padding: 15px 40px; 
                font-size: 1.5rem; 
                border-radius: 12px; 
                font-weight: bold; 
                box-shadow: 0 10px 15px rgba(0,0,0,0.3);
                cursor: pointer;
            ">
                Tap to Wake Up
            </button>
        </div>
    `;
    
    document.body.appendChild(overlay);

    // 3. Handle the Wake Up (Soft reload for iOS stability)
    document.getElementById("btn-wake-up").addEventListener("click", () => {
        document.getElementById("btn-wake-up").innerText = "Waking up...";
        window.location.reload();
    });
}

/**
 * ⏱️ Resets the sleep mode countdown timer whenever activity is detected
 */
export function resetIdleTimer() {
    // If the app is already asleep, don't restart the timer
    if (document.getElementById("sleep-mode-overlay")) return;

    clearTimeout(idleTimer);
    idleTimer = setTimeout(putAppToSleep, IDLE_TIMEOUT_MS);
}

/**
 * 🚀 Initializes the Sleep Mode engine and attaches touch/click listeners
 */
export function initSleepEngine() {
    // 🟢 iPad/Touch Friendly Event Listeners
    const activityEvents = ['touchstart', 'click', 'mousemove', 'scroll', 'keydown'];

    activityEvents.forEach(event => {
        document.addEventListener(event, resetIdleTimer, { passive: true });
    });

    // Start the timer when the script first loads
    resetIdleTimer();
}