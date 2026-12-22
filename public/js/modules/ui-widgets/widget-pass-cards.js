// =====================================================================
// 🎫 PASS CARDS & DASHBOARD LIST RENDERER
// FILE: public/js/modules/ui-widgets/widget-pass-cards.js
// =====================================================================
// Renders pass cards into Teacher and Admin dashboard columns using
// action and banner builders from widget-pass-actions.js.
// =====================================================================
import "./widget-dialogs.js";
import {
    formatLocationWithTeacher,
    buildPassActionButtons,
    buildPassBanners
} from "./widget-pass-actions.js";

const PENDING_STATUSES = ["waitlist", "pending", "pending_student", "pending_restricted", "pending_warning"];

function formatPassTime(ts) {
    return ts && typeof ts.toDate === "function"
        ? new Date(ts.toDate()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "--:--";
}

function getCardPalette(pass, isRestricted, isWarning) {
    const isNormalActiveOrPending = ["pending", "pending_student", "waitlist", "active"].includes(pass.status);

    let bg = "#ffffff";
    let border = "#eaedf2";
    if (isRestricted) {
        bg = "#ffebee";
        border = "#ef5350";
    } else if (isWarning) {
        bg = "#fffde7";
        border = "#fbc02d";
    } else if (isNormalActiveOrPending) {
        bg = "#e8f5e9";
        border = "#81c784";
    }

    let leftBorder = "#0277bd";
    if (pass.status.includes("pending") || pass.status === "waitlist") leftBorder = "#ff9800";
    if (pass.status.includes("active")) leftBorder = "#4caf50";
    if (pass.status.includes("returned") || pass.status === "archived" || pass.status === "fraudulent_review") leftBorder = "#757575";
    if (pass.status === "fraudulent_review") leftBorder = "#c62828";

    return { bg, border, leftBorder };
}

/**
 * Dynamically renders pass cards into designated dashboard containers.
 */
export function renderPassList(passes, containerId, countId) {
    const container = document.getElementById(containerId);
    const countBadge = document.getElementById(countId);

    if (countBadge) countBadge.innerText = passes.length;
    if (!container) return;

    if (passes.length === 0) {
        container.innerHTML = `<p style="color: #666; font-style: italic; padding: 15px 5px;">No passes.</p>`;
        return;
    }

    container.innerHTML = passes.map((pass) => {
        const requiresCheckIn = pass.requiresCheckIn !== false
            && pass.isNoCheckIn !== true
            && pass.targetTeacher
            && pass.targetTeacher !== "No Receiving Teacher"
            && pass.targetTeacher !== "Unknown";

        const isBypassedStatus = ["active_bypassed", "returned_bypassed"].includes(pass.status);
        const isWarning = pass.status === "pending_warning" || (isBypassedStatus && pass.warningReason);
        const isRestricted = pass.status === "pending_restricted" || (isBypassedStatus && !pass.warningReason);

        const { bg, border, leftBorder } = getCardPalette(pass, isRestricted, isWarning);
        const { waitlistBadgeHTML, restrictionBannerHTML, staleNoteHTML, fraudNoteHTML } = buildPassBanners(
            pass, isRestricted, isWarning, isBypassedStatus
        );
        const actionButtons = buildPassActionButtons(pass, requiresCheckIn);

        const originDisplay = formatLocationWithTeacher(pass.originRoom || pass.origin || "Unknown", pass.originTeacherLastName);
        const destLabelClean = formatLocationWithTeacher(pass.destination, pass.targetTeacher);

        const destinationDisplay = (pass.originalDestination && pass.originalDestination !== pass.destination)
            ? `<del style="color: #999;">${pass.originalDestination}</del> <strong style="color: #2e7d32;">${destLabelClean}</strong>`
            : `<strong>${destLabelClean}</strong>`;

        const editNoteHTML = pass.editedBy
            ? `<div style="font-size: 0.8rem; color: #e65100; font-style: italic; margin-top: 4px;">✏️ Edited by ${pass.editedBy}</div>`
            : "";

        let timelineHTML = "";
        if (!PENDING_STATUSES.includes(pass.status)) {
            timelineHTML = `
                <div style="font-size: 0.8rem; color: #666; margin-top: 8px; background: rgba(255,255,255,0.6); padding: 6px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.1);">
                    <div style="display: flex; justify-content: space-between;"><span>🛫 Left Origin:</span> <strong>${formatPassTime(pass.acceptedAt)}</strong></div>
                    ${requiresCheckIn ? `<div style="display: flex; justify-content: space-between;"><span>📍 Arrived Dest:</span> <strong>${formatPassTime(pass.arrivedAt)}</strong></div>` : ""}
                    ${requiresCheckIn ? `<div style="display: flex; justify-content: space-between;"><span>🚶 Left Dest:</span> <strong>${formatPassTime(pass.departedAt)}</strong></div>` : ""}
                    <div style="display: flex; justify-content: space-between;"><span>🏠 Returned:</span> <strong>${formatPassTime(pass.returnedAt)}</strong></div>
                </div>
            `;
        }

        return `
            <div class="pass-card" style="background: ${bg}; border: 1px solid ${border}; border-left: 5px solid ${leftBorder}; padding: 15px; margin-bottom: 12px; border-radius: var(--radius, 8px); box-shadow: 0 2px 5px rgba(0,0,0,0.05);">
                <div style="display: flex; justify-content: space-between; align-items: center; font-weight: bold; margin-bottom: 5px;">
                    <span style="font-size: 1.1rem; color: var(--text-dark, #1a1a1a);">👤 ${pass.studentDisplayName}</span>
                    <span class="badge" style="text-transform: uppercase; font-size: 0.75rem; background: #eee;">${pass.type}</span>
                </div>
                ${waitlistBadgeHTML}
                ${restrictionBannerHTML}
                <div style="color: #555; font-size: 0.95rem; margin-bottom: 2px;">
                    🛫 Origin: <strong>${originDisplay}</strong>
                </div>
                <div style="color: #555; font-size: 0.95rem; margin-bottom: 5px;">
                    📍 Destination: ${destinationDisplay}
                </div>
                ${timelineHTML}
                ${editNoteHTML}
                ${fraudNoteHTML}
                ${pass.senderName ? `<div style="color: #888; font-size: 0.85rem; font-style: italic; margin-top: 4px;">Initiated by: ${pass.senderName}</div>` : ""}
                ${staleNoteHTML}
                ${actionButtons}
            </div>
        `;
    }).join("");
}