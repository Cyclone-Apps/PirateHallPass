// Admin Pass History UI & Dialog Helpers (rendering, formatting, confirmation)
// FILE: public/js/features/f-pass-history-ui.js

// Safely converts a Firestore Timestamp, { seconds }, Date, or string to Date
export function toSafeDate(val) {
    if (!val) return null;
    const d = typeof val.toDate === "function" ? val.toDate()
        : typeof val.seconds === "number" ? new Date(val.seconds * 1000)
        : new Date(val);
    return isNaN(d.getTime()) ? null : d;
}

const fmtTime = (d) => d ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--";

// Escapes HTML characters to prevent broken markup or script injection
const esc = (v) => String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

// Populates an autocomplete <datalist> with sorted unique strings
export function populateDatalist(id, valueSet) {
    const datalist = document.getElementById(id);
    if (!datalist) return;
    datalist.innerHTML = "";
    Array.from(valueSet).sort().forEach((val) => {
        if (val && String(val).trim()) {
            const opt = document.createElement("option");
            opt.value = val;
            datalist.appendChild(opt);
        }
    });
}

// Formats a strikethrough diff when an original value was edited
function formatDiff(currentText, originalText) {
    if (originalText && originalText !== currentText) {
        return `<del style="color: #d32f2f;">${originalText}</del> <strong style="color: #d32f2f; margin-left: 5px;">${currentText}</strong>`;
    }
    return `<strong>${currentText}</strong>`;
}

// Renders filtered pass cards into the history container
export function renderAdminHistoryPasses(passes, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = "";

    if (!passes.length) {
        container.innerHTML = `<div style="padding: 15px; color: #777; font-style: italic;">No passes match these filters.</div>`;
        return;
    }

    const fragment = document.createDocumentFragment();

    passes.forEach((pass) => {
        const startStr = fmtTime(toSafeDate(pass.acceptedAt) || toSafeDate(pass.createdAt));
        const endStr = fmtTime(toSafeDate(pass.returnedAt));
        const origStart = toSafeDate(pass.originalAcceptedAt);
        const origEnd = toSafeDate(pass.originalReturnedAt);

        const originTeacher = pass.originTeacherLastName ? ` (${esc(pass.originTeacherLastName)})` : "";
        const destTeacher = pass.destTeacherLastName ? ` (${esc(pass.destTeacherLastName)})` : "";

        const destHTML = pass.originalDestination && pass.originalDestination !== pass.destination
            ? `<del style="color: #d32f2f;">${esc(pass.originalDestination)}</del> <strong style="color: #d32f2f; margin-left: 5px;">${esc(pass.destination)}${destTeacher}</strong>`
            : `<strong>${esc(pass.destination || "Unknown")}${destTeacher}</strong>`;

        const startHTML = formatDiff(startStr, origStart ? fmtTime(origStart) : null);
        const endHTML = formatDiff(endStr, origEnd ? fmtTime(origEnd) : null);

        const isFraud = pass.status === "fraudulent_review" || Boolean(pass.fraudExplanation);
        const borderColor = isFraud ? "#c62828" : "#607d8b";

        const editNote = pass.editedBy
            ? `<div style="font-size: 0.8rem; color: #e65100; font-style: italic; margin: 4px 0 8px;">✏️ Edited by ${esc(pass.editedBy)}</div>`
            : "";

        const fraudNote = isFraud
            ? `<div style="background: #ffebee; border: 1px solid #ffcdd2; color: #c62828; padding: 6px; border-radius: 4px; font-size: 0.85rem; margin-bottom: 10px;">
                <strong>🚩 Fraudulent Flag:</strong> ${esc(pass.fraudExplanation || "Sent to Admin for review.")}
               </div>`
            : "";

        const card = document.createElement("div");
        card.style.cssText = `background: white; border: 1px solid #eaedf2; border-left: 5px solid ${borderColor}; padding: 15px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.05); margin-bottom: 10px;`;

        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; font-weight: bold; margin-bottom: 12px;">
                <span style="font-size: 1.1rem; color: #1a1a1a;">🧑‍🎓 ${esc(pass.studentDisplayName || pass.studentName || "Unknown")}</span>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span class="badge" style="text-transform: uppercase; font-size: 0.75rem; background: #eee; padding: 2px 6px; border-radius: 4px;">${esc(pass.type || "Pass")}</span>
                    <button class="btn-admin-edit-pass" data-id="${esc(pass.id)}" title="Edit Pass" style="background: none; border: none; cursor: pointer; font-size: 1.1rem; padding: 0;">✏️</button>
                    <button class="btn-admin-delete-pass" data-id="${esc(pass.id)}" title="Delete Pass" style="background: none; border: none; cursor: pointer; font-size: 1.1rem; padding: 0;">🗑️</button>
                </div>
            </div>
            ${fraudNote}
            <div style="color: #444; font-size: 0.95rem; margin-bottom: 6px;">🛫 Origin: <strong>${esc(pass.origin || "Unknown")}${originTeacher}</strong></div>
            <div style="color: #444; font-size: 0.95rem; margin-bottom: 12px;">📍 Destination: ${destHTML}</div>
            ${editNote}
            <div style="background: #fff; border: 1px solid #e0e0e0; padding: 10px 12px; border-radius: 6px; font-size: 0.9rem; color: #555;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;"><span>🛫 Left Origin:</span>${startHTML}</div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;"><span>📍 Arrived Dest:</span><strong>${fmtTime(toSafeDate(pass.arrivedAt))}</strong></div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;"><span>🚶 Left Dest:</span><strong>${fmtTime(toSafeDate(pass.departedAt))}</strong></div>
                <div style="display: flex; justify-content: space-between;"><span>🏠 Returned:</span>${endHTML}</div>
            </div>
            <div style="margin-top: 12px; font-size: 0.85rem; color: #888; font-style: italic;">
                Initiated by: ${esc(pass.proxyBy || pass.senderName || pass.studentDisplayName || "Unknown")}
            </div>
        `;
        fragment.appendChild(card);
    });

    container.appendChild(fragment);
}

// Compact native <dialog> confirmation (avoids blocking browser popups)
export function confirmHistoryAction(title, message, confirmLabel = "Confirm") {
    return new Promise((resolve) => {
        const dlg = document.createElement("dialog");
        dlg.style.cssText = "border: none; border-radius: 10px; padding: 20px; max-width: 380px; width: 90%; box-shadow: 0 12px 30px rgba(0,0,0,0.25); font-family: system-ui, sans-serif;";
        dlg.innerHTML = `
            <h3 style="margin: 0 0 8px; font-size: 1.1rem;">${esc(title)}</h3>
            <p style="margin: 0 0 18px; color: #475569; font-size: 0.92rem; line-height: 1.45;">${esc(message)}</p>
            <div style="display: flex; justify-content: flex-end; gap: 8px;">
                <button type="button" value="cancel" style="padding: 8px 14px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; cursor: pointer;">Cancel</button>
                <button type="button" value="ok" style="padding: 8px 14px; border: none; border-radius: 6px; background: #c62828; color: #fff; font-weight: 600; cursor: pointer;">${esc(confirmLabel)}</button>
            </div>
        `;
        const finish = (accepted) => { dlg.remove(); resolve(accepted); };
        dlg.querySelector('[value="cancel"]').onclick = () => finish(false);
        dlg.querySelector('[value="ok"]').onclick = () => finish(true);
        dlg.addEventListener("cancel", (e) => { e.preventDefault(); finish(false); });
        document.body.appendChild(dlg);
        dlg.showModal();
    });
}