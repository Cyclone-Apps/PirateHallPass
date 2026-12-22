// =====================================================================
// 🎨 WAITLIST DOM BUILDER & MODE RENDERERS
// FILE: public/js/student/waitlist-view.js
// =====================================================================
// Companion module for waitlist-ui.js. Pure DOM & formatting helpers
// for the Yellow "Waiting in Line" and Green "Spot Open / Claim" views.
// =====================================================================

/**
 * Safely converts a Firestore Timestamp or Date-like value to epoch milliseconds.
 */
export function toMillisSafe(ts) {
    if (!ts) return null;
    if (typeof ts.toMillis === "function") return ts.toMillis();
    if (typeof ts.toDate === "function") return ts.toDate().getTime();
    if (typeof ts.seconds === "number") return ts.seconds * 1000;
    const ms = new Date(ts).getTime();
    return Number.isNaN(ms) ? null : ms;
}

/**
 * Formats seconds as M:SS (e.g., 1:30).
 */
export function formatCountdown(totalSeconds) {
    const safe = Math.max(0, Math.ceil(totalSeconds));
    const mins = Math.floor(safe / 60);
    const secs = String(safe % 60).padStart(2, "0");
    return `${mins}:${secs}`;
}

/**
 * Hides selection panels, builds and mounts #waitlist-panel, and returns
 * element references for waitlist-ui.js to update in real time.
 */
export function mountWaitlistPanel(destination, autoClearMin) {
    const startContainer = document.getElementById("start-pass-container");
    const originPanel = document.getElementById("origin-selection");
    const destPanel = document.getElementById("destination-selection");
    if (startContainer) startContainer.style.display = "none";
    if (originPanel) originPanel.style.display = "none";
    if (destPanel) destPanel.style.display = "none";

    document.getElementById("waitlist-panel")?.remove();

    const panel = document.createElement("div");
    panel.id = "waitlist-panel";
    panel.style.cssText = `
        background: #fff59d;
        padding: 28px;
        border-radius: 12px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.1);
        border: 3px solid #fbc02d;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        width: 100%;
        box-sizing: border-box;
        margin-bottom: 20px;
        grid-column: 1 / -1;
        transition: background-color 0.3s ease, border-color 0.3s ease;
    `;

    panel.innerHTML = `
        <h2 id="waitlist-heading" style="margin-top: 0; margin-bottom: 6px; color: #333; font-size: 1.8rem;">
            ${destination} is Full
        </h2>
        <p id="waitlist-subtitle" style="color: #555; font-size: 1.05rem; margin-top: 0; margin-bottom: 18px;">
            You have been placed in the waiting line.
        </p>

        <div id="waitlist-position" style="
            background: white; color: #f57f17; border-radius: 50%;
            width: 110px; height: 110px; display: flex; align-items: center;
            justify-content: center; font-size: 2.6rem; font-weight: 900;
            margin: 0 auto 16px auto; border: 4px solid #f57f17;
            box-shadow: inset 0 2px 5px rgba(0,0,0,0.1);
            font-variant-numeric: tabular-nums;
        ">...</div>

        <p id="waitlist-status-text" style="font-weight: bold; color: #f57f17; margin-top: 0; margin-bottom: 22px; font-size: 1.2rem; max-width: 440px;">
            Checking your place in line...
        </p>

        <button id="btn-claim-spot" style="
            display: none; background: #2e7d32; color: white; border: none;
            padding: 16px; width: 100%; max-width: 320px; font-size: 1.35rem;
            font-weight: bold; border-radius: 8px; cursor: pointer; margin-bottom: 14px;
            box-shadow: 0 4px 10px rgba(46, 125, 50, 0.3);
        ">✅ Claim Your Spot!</button>

        <button id="btn-leave-line" style="
            background: white; color: #c62828; border: 2px solid #c62828;
            padding: 12px; width: 100%; max-width: 320px; font-size: 1rem;
            font-weight: bold; border-radius: 8px; cursor: pointer;
        ">Cancel (Leave Line)</button>

        <p style="color: #777; font-size: 0.82rem; margin-top: 14px; margin-bottom: 0;">
            Waitlist automatically clears after ${autoClearMin} minutes.
        </p>
    `;

    const flowContainer = document.getElementById("pass-creation-flow");
    if (flowContainer) {
        flowContainer.insertBefore(panel, flowContainer.firstChild);
    } else {
        document.body.appendChild(panel);
    }

    return {
        panel,
        headingEl: document.getElementById("waitlist-heading"),
        subtitleEl: document.getElementById("waitlist-subtitle"),
        positionEl: document.getElementById("waitlist-position"),
        statusTextEl: document.getElementById("waitlist-status-text"),
        btnClaim: document.getElementById("btn-claim-spot"),
        btnLeave: document.getElementById("btn-leave-line")
    };
}

/**
 * Switches the waitlist card into Yellow "Waiting in Line" mode.
 */
export function renderWaitingMode(els, destination, position) {
    els.panel.style.background = "#fff59d";
    els.panel.style.borderColor = "#fbc02d";
    if (els.headingEl) els.headingEl.innerText = `${destination} is Full`;
    if (els.subtitleEl) els.subtitleEl.innerText = "You have been placed in the waiting line.";
    if (els.positionEl) {
        els.positionEl.innerText = `#${position}`;
        els.positionEl.style.borderColor = "#f57f17";
        els.positionEl.style.color = "#f57f17";
        els.positionEl.style.fontSize = "2.6rem";
    }
    if (els.statusTextEl) {
        els.statusTextEl.style.color = "#f57f17";
        els.statusTextEl.innerText = position <= 1
            ? "You are next in line!"
            : `${position - 1} student${position - 1 === 1 ? "" : "s"} ahead of you...`;
    }
    if (els.btnClaim) els.btnClaim.style.display = "none";
}

/**
 * Switches the waitlist card into Green "Spot Open — Claim Now" mode with countdown.
 */
export function renderClaimMode(els, destination, secondsLeft) {
    els.panel.style.background = "#e8f5e9";
    els.panel.style.borderColor = "#2e7d32";
    if (els.headingEl) els.headingEl.innerText = `Spot Open: ${destination}`;
    if (els.subtitleEl) els.subtitleEl.innerText = "Tap Claim to request approval from your teacher.";
    if (els.positionEl) {
        els.positionEl.style.borderColor = "#2e7d32";
        els.positionEl.style.color = "#2e7d32";
        els.positionEl.style.fontSize = "2.1rem";
        els.positionEl.innerText = secondsLeft > 0 ? formatCountdown(secondsLeft) : "OPEN";
    }
    if (els.statusTextEl) {
        els.statusTextEl.style.color = "#2e7d32";
        els.statusTextEl.innerText = secondsLeft > 0
            ? `It's your turn! Claim within ${formatCountdown(secondsLeft)} to hold your spot.`
            : "Your spot is still open! Tap Claim — if another student joins, you'll swap spots.";
    }
    if (els.btnClaim) els.btnClaim.style.display = "block";
}