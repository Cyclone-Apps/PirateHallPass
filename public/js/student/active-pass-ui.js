// =====================================================================
// 🎨 ACTIVE PASS UI SKELETON, TIMER DISPLAY & RESET HELPERS
// FILE: public/js/student/active-pass-ui.js
// =====================================================================
// Companion module for active-pass.js, active-pass-recovery.js, and
// pass-flow-handlers.js. Centralizes the shared #approval-panel DOM
// skeleton so it is never duplicated across files.
// =====================================================================
import { PASS_SETTINGS } from "../../settings.js";

/**
 * Safely computes elapsed whole seconds from a Firestore Timestamp (never negative).
 */
export function getElapsedSecondsFromTimestamp(ts) {
    if (!ts) return 0;
    const ms = typeof ts.toMillis === "function"
        ? ts.toMillis()
        : typeof ts.seconds === "number"
            ? ts.seconds * 1000
            : new Date(ts).getTime();
    if (!ms || Number.isNaN(ms)) return 0;
    return Math.max(0, Math.floor((Date.now() - ms) / 1000));
}

/**
 * Lightweight non-blocking toast for network errors (avoids alert()).
 */
export function showActivePassToast(message) {
    let toast = document.getElementById("active-pass-toast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "active-pass-toast";
        Object.assign(toast.style, {
            position: "fixed", bottom: "24px", left: "50%", transform: "translateX(-50%)",
            background: "#c62828", color: "#fff", padding: "12px 20px", borderRadius: "10px",
            fontSize: "0.95rem", fontWeight: "600", boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
            zIndex: "10000", transition: "opacity 0.25s ease", textAlign: "center"
        });
        document.body.appendChild(toast);
    }
    toast.innerText = message;
    toast.style.opacity = "1";
    toast.style.display = "block";
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
        toast.style.opacity = "0";
        setTimeout(() => { toast.style.display = "none"; }, 250);
    }, 3500);
}

/**
 * Ensures the #approval-panel DOM skeleton exists before transitioning into an
 * active pass (used during session recovery and remote teacher overrides).
 */
export function ensureActivePassSkeleton(studentName, origin, destination) {
    const flowContainer = document.getElementById("pass-creation-flow");
    if (!flowContainer) return;

    const startContainer = document.getElementById("start-pass-container");
    const originPanel = document.getElementById("origin-selection");
    const destPanel = document.getElementById("destination-selection");
    if (startContainer) startContainer.style.display = "none";
    if (originPanel) originPanel.style.display = "none";
    if (destPanel) destPanel.style.display = "none";

    if (document.getElementById("approval-panel")) return;

    const approvalPanel = document.createElement("div");
    approvalPanel.id = "approval-panel";
    approvalPanel.style.gridColumn = "span 2";
    approvalPanel.style.height = "100%";
    approvalPanel.style.minHeight = "0";

    approvalPanel.innerHTML = `
        <div id="approval-inner-box" style="background: #e8f5e9; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); border: 4px solid var(--pirate-red, #c62828); padding: 15px 20px; display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; height: 100%; box-sizing: border-box;">
            <div id="approval-header-text" style="margin-top: 0; margin-bottom: 5px; font-size: 1.2rem; text-align: center;"></div>
            <h1 style="font-size: 3.5rem; margin: 0; color: #111; line-height: 1; text-align: center; font-weight: 900;">${studentName}</h1>
            <div style="display: flex; gap: 10px; width: 100%; justify-content: space-around; align-items: center; text-align: center;">
                <div style="flex: 1;">
                    <div style="color: #666; font-size: 1.1rem; font-weight: bold; margin-bottom: 5px;">📍 Starting From...</div>
                    <div style="font-size: 1.8rem; font-weight: 800; color: #333;">${origin}</div>
                </div>
                <div style="font-size: 2rem; color: #ccc;">➡️</div>
                <div style="flex: 1;">
                    <div style="color: #666; font-size: 1.1rem; font-weight: bold; margin-bottom: 5px;">🎯 Going To...</div>
                    <div style="font-size: 1.8rem; font-weight: 800; color: #333;">${destination}</div>
                </div>
            </div>
            <div id="approval-action-buttons" style="width: 100%; margin: 10px 0;"></div>
            <div id="approval-cancel-container" style="width: 100%;"></div>
        </div>
    `;

    if (startContainer) {
        startContainer.insertAdjacentElement("afterend", approvalPanel);
    } else {
        flowContainer.prepend(approvalPanel);
    }
}

/**
 * Builds the active pass reminder banner message based on pass type and stage:
 * 1. 4-stage pass on return leg (`needs_end` / "End Pass" stage) -> return iPad to starting teacher
 * 2. Office check-in destinations (Nurse, Elementary, Library) -> office warning
 * 3. 4-stage passes -> hand iPad to destination teacher upon arrival
 * 4. 2-stage passes -> give iPad to starting teacher before leaving
 */
function buildActivePassBannerText(destination, requiresCheckIn, origin, currentPassState = null) {
    if (requiresCheckIn && currentPassState === "needs_end") {
        const originTeacher = String(origin || readOriginFromDOM() || "your teacher").trim();
        return `⚠️ Give your iPad back to ${originTeacher} when you return.`;
    }

    const officeDestinations = PASS_SETTINGS.officeCheckInDestinations || ["Nurse", "Elementary", "Library"];
    if (officeDestinations.includes(destination)) {
        return "⚠️ Check in at the office before going to your destination";
    }

    if (requiresCheckIn) {
        const destTeacher = String(destination || "your destination teacher").trim();
        return `⚠️ Give your iPad to ${destTeacher} when you arrive at your destination.`;
    }

    const originTeacher = String(origin || readOriginFromDOM() || "your teacher").trim();
    return `⚠️ If ${originTeacher} does not have your iPad give them it before you leave.`;
}

/**
 * Fallback helper to read the displayed "Starting From..." label from #approval-inner-box
 * if a caller did not explicitly pass `origin`.
 */
function readOriginFromDOM() {
    const innerBox = document.getElementById("approval-inner-box");
    if (!innerBox) return "";
    const labels = innerBox.querySelectorAll("div");
    for (const el of labels) {
        if (el.childElementCount === 0 && el.textContent.includes("Starting From")) {
            return el.nextElementSibling?.textContent?.trim() || "";
        }
    }
    return "";
}

/**
 * Updates the blinking banner text in place (used on stage changes or if origin arrives asynchronously).
 */
export function updateActivePassBanner(destination, requiresCheckIn, origin, currentPassState = null) {
    const bannerSpan = document.getElementById("active-pass-banner-text");
    if (!bannerSpan) return;
    bannerSpan.textContent = buildActivePassBannerText(destination, requiresCheckIn, origin, currentPassState);
}

/**
 * Styles the inner box, injects the timer display + dark-gray blinking reminder
 * banner, and ensures the blinker CSS animation exists.
 */
export function renderActivePassShell(destination, requiresCheckIn = false, origin = "", currentPassState = null) {
    const innerBox = document.getElementById("approval-inner-box");
    if (innerBox) {
        innerBox.style.borderColor = "var(--pirate-red, #c62828)";
        innerBox.style.backgroundColor = "#e8f5e9";
    }

    const buttonArea = document.getElementById("approval-action-buttons");
    if (buttonArea) {
        buttonArea.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; width: 100%;">
                <div id="active-pass-timer" style="font-size: 4rem; font-weight: 900; color: #111; text-align: center; font-variant-numeric: tabular-nums; line-height: 1;">00:00</div>
                <div style="background-color: var(--text-dark, #1a1a1a); border-radius: 10px; padding: 10px 18px; margin-top: 10px; max-width: 95%; box-sizing: border-box; text-align: center; box-shadow: 0 2px 6px rgba(0,0,0,0.2);">
                    <span id="active-pass-banner-text" style="color: var(--pirate-red, #ef1a14); font-weight: bold; font-size: 1.1rem; animation: blinker 1.5s linear infinite; display: inline-block;"></span>
                </div>
            </div>
        `;
        updateActivePassBanner(destination, requiresCheckIn, origin, currentPassState);
    }

    if (!document.getElementById("blink-style")) {
        const style = document.createElement("style");
        style.id = "blink-style";
        style.innerHTML = `@keyframes blinker { 50% { opacity: 0; } }`;
        document.head.appendChild(style);
    }
}

/**
 * Updates the blinking status badge and renders the stage-specific action button.
 */
export function renderActiveStageControls(currentPassState, onActionClick) {
    const headerText = document.getElementById("approval-header-text");
    if (headerText) {
        headerText.innerHTML = currentPassState === "checked_in"
            ? `<span style="color: #0277bd; font-weight: bold;">🏢 CHECKED IN AT DESTINATION</span>`
            : `<span style="color: #28a745; animation: blinker 1.5s linear infinite; font-weight: bold;">🟢 ACTIVE PASS</span>`;
    }

    const cancelContainer = document.getElementById("approval-cancel-container");
    if (!cancelContainer) return;

    const buttonConfig = currentPassState === "needs_check_in"
        ? { bg: "#17a2b8", color: "white", label: "🏢 Check In Student" }
        : currentPassState === "checked_in"
            ? { bg: "#ffc107", color: "black", label: "🚶 Depart Student" }
            : { bg: "#dc3545", color: "white", label: "🛑 End Pass" };

    cancelContainer.innerHTML = `
        <button id="btn-state-action" style="width:100%; padding: 15px; font-size: 1.5rem; background: ${buttonConfig.bg}; color: ${buttonConfig.color}; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">
            ${buttonConfig.label}
        </button>
    `;

    const actionBtn = document.getElementById("btn-state-action");
    if (actionBtn && typeof onActionClick === "function") {
        actionBtn.addEventListener("click", () => onActionClick(actionBtn));
    }
}

/**
 * Updates the MM:SS live timer readout.
 */
export function updateTimerDisplay(totalSeconds) {
    const timerDisplay = document.getElementById("active-pass-timer");
    if (!timerDisplay) return;
    const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const secs = String(totalSeconds % 60).padStart(2, "0");
    timerDisplay.innerText = `${mins}:${secs}`;
}

/**
 * Soft-resets the student kiosk back to the "Start A New Pass" default view.
 */
export function resetKioskUI() {
    document.getElementById("approval-panel")?.remove();

    const originPanel = document.getElementById("origin-selection");
    const destPanel = document.getElementById("destination-selection");
    if (originPanel) originPanel.style.display = "none";
    if (destPanel) destPanel.style.display = "none";

    const startBtnContainer = document.getElementById("start-pass-container");
    if (startBtnContainer) startBtnContainer.style.display = "flex";

    console.log("✅ Kiosk UI reset to default state.");
}