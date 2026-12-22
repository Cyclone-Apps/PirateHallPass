// =====================================================================
// 🎛️ PASS CARD ACTION BUTTONS, BANNERS & LABEL HELPERS
// FILE: public/js/modules/ui-widgets/widget-pass-actions.js
// =====================================================================
// Pure HTML builder helpers for widget-pass-cards.js.
// Handles duplicate-safe location labels, role-based action buttons,
// waitlist badges, restriction/warning banners, and stale pass alerts.
// =====================================================================

/**
 * Formats a location label with an optional teacher name in parentheses,
 * avoiding duplicates like "Mr. Orr (Brian Orr)" or "Nurse (Nurse)".
 */
export function formatLocationWithTeacher(locationLabel, teacherLabel) {
    const loc = String(locationLabel || "Unknown").trim();
    const teacher = String(teacherLabel || "").trim();

    if (!teacher || teacher === "Unknown" || teacher === "No Receiving Teacher") {
        return loc;
    }

    const locLower = loc.toLowerCase();
    const teacherLower = teacher.toLowerCase();
    const lastWord = teacherLower.split(/\s+/).pop();

    if (
        locLower === teacherLower
        || locLower.includes(teacherLower)
        || (lastWord && lastWord.length > 1 && locLower.includes(lastWord))
    ) {
        return loc;
    }

    return `${loc} (${teacher})`;
}

/**
 * Builds the action button row for a pass card based on status, role, and
 * 2-stage vs 4-stage check-in mode.
 */
export function buildPassActionButtons(pass, requiresCheckIn) {
    // Stale unverified pass overrides normal buttons
    if (pass.needsVerification) {
        return `
            <div style="display: flex; gap: 5px; margin-top: 10px;">
                <button onclick="window.resolveStalePass('${pass.id}', 'completed')" style="flex: 1; background: #2e7d32; color: white; border: none; padding: 8px; border-radius: 4px; font-size: 0.85rem; font-weight: bold; cursor: pointer;">Complete</button>
                <button onclick="window.resolveStalePass('${pass.id}', 'deleted')" style="flex: 1; background: #c62828; color: white; border: none; padding: 8px; border-radius: 4px; font-size: 0.85rem; font-weight: bold; cursor: pointer;">Delete</button>
            </div>
        `;
    }

    const deleteBtnHTML = `<button class="btn-delete-pass-confirm" data-id="${pass.id}" style="padding: 8px 12px; font-size: 1rem; background-color: #ced0d0; border: none; color: #333; border-radius: 4px; cursor: pointer;" title="Delete Pass">🗑️</button>`;
    const editBtnHTML = `<button class="card-btn" onclick="window.handleEditPass('${pass.id}')" style="padding: 8px 12px; font-size: 1rem; background-color: #ced0d0; border: none; color: #333; border-radius: 4px; cursor: pointer;" title="Edit Pass">✏️</button>`;

    const userName = window.currentUser?.displayName;
    const roleLower = window.userRole?.toLowerCase();
    const isOriginTeacher = pass.originTeacher === userName;
    const isTargetTeacher = pass.targetTeacher === userName;
    const isAdmin = roleLower === "admin" || roleLower === "superadmin";

    // 1. Pending / Waitlist / Restricted / Warning
    if (["pending", "pending_student", "pending_restricted", "pending_warning", "waitlist"].includes(pass.status)) {
        if (!isOriginTeacher && !isAdmin) {
            return `
                <div style="display: flex; justify-content: center; margin-top: 10px; background: #f5f5f5; padding: 10px; border-radius: 4px; border: 1px dashed #ccc;">
                    <span style="color: #666; font-style: italic; font-size: 0.9rem;">⏳ Waiting for origin teacher...</span>
                </div>
            `;
        }

        let approveBtnText = "Approve";
        let approveBtnBg = "#2e7d32";
        if (pass.status === "pending_restricted") {
            approveBtnText = "⚠️ Override & Approve";
            approveBtnBg = "#f57c00";
        } else if (pass.status === "pending_warning") {
            approveBtnText = "⚠️ Approve Warning";
            approveBtnBg = "#fbc02d";
        }

        return `
            <div style="display: flex; gap: 10px; margin-top: 10px;">
                <button class="card-btn" data-id="${pass.id}" data-action="active" data-current-status="${pass.status}" style="padding: 8px 15px; font-size: 0.9rem; background-color: ${approveBtnBg}; border: none; color: white; border-radius: 4px; cursor: pointer; font-weight: bold; flex: 1;">${approveBtnText}</button>
                <button class="card-btn" data-id="${pass.id}" data-action="rejected" data-current-status="${pass.status}" style="padding: 8px 15px; font-size: 0.9rem; background-color: #c62828; border: none; color: white; border-radius: 4px; cursor: pointer; font-weight: bold;">Reject</button>
                ${editBtnHTML}
                ${deleteBtnHTML}
            </div>
        `;
    }

    // 2. Active / Overridden Active Passes
    if (pass.status === "active" || pass.status === "active_bypassed") {
        if (!isOriginTeacher && !isTargetTeacher && !isAdmin) {
            return `
                <div style="display: flex; justify-content: center; margin-top: 10px;">
                    <span style="color: #999; font-style: italic; font-size: 0.8rem;">🔒 View Only</span>
                </div>
            `;
        }

        let primaryAction = { action: "returned", bg: "#2e7d32", label: "✅ Student Returned" };
        if (requiresCheckIn) {
            if (!pass.arrivedAt) {
                primaryAction = { action: "arrived", bg: "#0288d1", label: "📍 Arrived at Dest" };
            } else if (!pass.departedAt) {
                primaryAction = { action: "departed", bg: "#f57c00", label: "🚶 Departed Dest" };
            } else {
                primaryAction = { action: "returned", bg: "#2e7d32", label: "✅ Student Returned Home" };
            }
        }

        return `
            <div style="display: flex; gap: 10px; margin-top: 10px;">
                <button class="card-btn" data-id="${pass.id}" data-action="${primaryAction.action}" data-current-status="${pass.status}" style="padding: 8px 15px; font-size: 0.9rem; background-color: ${primaryAction.bg}; border: none; color: white; border-radius: 4px; cursor: pointer; font-weight: bold; flex: 1;">${primaryAction.label}</button>
                ${editBtnHTML}
                ${deleteBtnHTML}
            </div>
        `;
    }

    // 3. Flagged / Bypassed Review Alerts
    if (pass.status === "returned_bypassed" || pass.status === "fraudulent_review") {
        return `
            <div style="display: flex; gap: 10px; margin-top: 10px;">
                <button class="card-btn" data-id="${pass.id}" data-action="archived" data-current-status="${pass.status}" style="flex: 1; padding: 8px 15px; font-size: 0.9rem; background-color: #757575; border: none; color: white; border-radius: 4px; cursor: pointer; font-weight: bold;">Clear Alert</button>
                ${editBtnHTML}
                ${deleteBtnHTML}
            </div>
        `;
    }

    // 4. Returned / Archived History Cards
    if (pass.status === "returned" || pass.status === "archived") {
        return `
            <div style="display: flex; gap: 10px; margin-top: 10px;">
                <button class="card-btn" onclick="window.handleEditPass('${pass.id}')" style="padding: 8px 15px; font-size: 0.9rem; background-color: #ced0d0; border: none; color: #333; border-radius: 4px; cursor: pointer; font-weight: bold; width: 100%;">✏️ Edit / Flag</button>
            </div>
        `;
    }

    return "";
}

/**
 * Builds the waitlist badge, restriction/warning banner, and stale/fraud notes.
 */
export function buildPassBanners(pass, isRestricted, isWarning, isBypassedStatus) {
    const waitlistBadgeHTML = pass.status === "waitlist"
        ? `<div style="margin-bottom: 8px;"><span style="background-color: #f57c00; color: white; padding: 4px 8px; border-radius: 4px; font-size: 0.85rem; font-weight: bold;">⏳ Waitlisted (#${pass.queuePosition})</span></div>`
        : pass.status === "pending_student"
            ? `<div style="margin-bottom: 8px;"><span style="background-color: #2e7d32; color: white; padding: 4px 8px; border-radius: 4px; font-size: 0.85rem; font-weight: bold;">🔔 Spot Ready — Waiting for Student to Claim</span></div>`
            : "";

    let restrictionBannerHTML = "";
    if (isRestricted) {
        const overrideText = pass.status === "pending_restricted"
            ? "<em>Overriding notifies admin.</em>"
            : `<strong style='color: #c62828;'>⚠️ Restriction was bypassed by ${pass.bypassedBy || "Admin"}</strong>`;

        const restrictionReason = pass.restrictionType === "area_lockdown"
            ? `Area Locked: <strong>${pass.lockedAreaName}</strong> is currently restricted.`
            : `<strong style="font-size: 0.9rem;">🚨 RESTRICTED PEER CONFLICT WITH ${pass.restrictedPeerName || pass.restrictedPeer || "RESTRICTED PEER"}</strong><br><span style="font-size: 0.8rem; color: #444;"><strong>Conflict:</strong> Student ID ${pass.restrictedPeer || "Admin Restriction"}</span>`;

        restrictionBannerHTML = `
            <div style="background: #ffcdd2; border-left: 5px solid #b71c1c; padding: 8px; margin-bottom: 8px; border-radius: 4px; font-size: 0.85rem;">
                <span style="color: #b71c1c; font-weight: 500;">${restrictionReason}</span><br>
                <span style="font-size: 0.8rem; color: #444;">${overrideText}</span>
            </div>
        `;
    } else if (isWarning) {
        const bypassNote = isBypassedStatus ? `<br><span style="font-size: 0.8rem; color: #444;"><em>Approved by teacher</em></span>` : "";
        restrictionBannerHTML = `
            <div style="background: #fff3cd; border-left: 5px solid #fbc02d; padding: 8px; margin-bottom: 8px; border-radius: 4px; font-size: 0.85rem;">
                <span style="color: #856404; font-weight: 500;">⚠️ <strong>Flagged:</strong> ${pass.warningReason || "High pass volume detected."}</span>${bypassNote}
            </div>
        `;
    }

    const staleNoteHTML = pass.needsVerification
        ? `<div style="background: #ffebee; border: 1px solid #c62828; color: #c62828; padding: 6px; border-radius: 4px; font-size: 0.85rem; margin-top: 8px; font-weight: bold;">
            ⚠️ UNVERIFIED: Student did not complete this pass previously. Please review.
           </div>`
        : "";

    const fraudNoteHTML = (pass.status === "fraudulent_review" || pass.fraudExplanation)
        ? `<div style="background: #ffebee; border: 1px solid #ffcdd2; color: #c62828; padding: 6px; border-radius: 4px; font-size: 0.85rem; margin-top: 8px;">
            <strong>🚩 Fraudulent Flag:</strong> ${pass.fraudExplanation || "Sent to Admin for review."}
           </div>`
        : "";

    return { waitlistBadgeHTML, restrictionBannerHTML, staleNoteHTML, fraudNoteHTML };
}