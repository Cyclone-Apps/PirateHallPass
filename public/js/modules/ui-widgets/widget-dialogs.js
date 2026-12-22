// =====================================================================
// 🔔 WIDGET DIALOGS, TOASTS & DELEGATED PASS HANDLERS
// FILE: public/js/modules/ui-widgets/widget-dialogs.js
// =====================================================================
// Centralizes non-blocking toasts, native <dialog> confirmations, the
// delegated pass delete listener, and the global `window.handleEditPass`.
// =====================================================================
import { db } from "../../firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { openFullEditPassModal } from "../../features/f-edit-pass.js";
import { updatePassStatus } from "../pass-engine.js";

/**
 * Displays a brief non-blocking toast notification in the bottom-right corner.
 */
export function showWidgetToast(message, isError = false) {
    let toast = document.getElementById("ui-widget-toast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "ui-widget-toast";
        Object.assign(toast.style, {
            position: "fixed", bottom: "20px", right: "20px", padding: "12px 18px",
            borderRadius: "8px", color: "#fff", fontWeight: "600", fontSize: "0.95rem",
            boxShadow: "0 8px 20px rgba(0,0,0,0.2)", zIndex: "10005", transition: "opacity 0.25s"
        });
        document.body.appendChild(toast);
    }
    toast.style.background = isError ? "#c62828" : "#1e293b";
    toast.innerText = message;
    toast.style.opacity = "1";
    toast.style.display = "block";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
        toast.style.opacity = "0";
        setTimeout(() => { toast.style.display = "none"; }, 250);
    }, 3000);
}

/**
 * Displays a non-blocking native <dialog> confirmation prompt.
 */
export function confirmWidgetAction(title, message, confirmLabel = "Delete") {
    return new Promise((resolve) => {
        const dlg = document.createElement("dialog");
        dlg.style.cssText = "border: none; border-radius: 10px; padding: 20px; max-width: 380px; width: 90%; box-shadow: 0 12px 30px rgba(0,0,0,0.25); font-family: system-ui, sans-serif;";
        dlg.innerHTML = `
            <h3 style="margin: 0 0 8px; font-size: 1.1rem; color: #111;">${title}</h3>
            <p style="margin: 0 0 18px; color: #475569; font-size: 0.92rem; line-height: 1.45;">${message}</p>
            <div style="display: flex; justify-content: flex-end; gap: 8px;">
                <button type="button" value="cancel" style="padding: 8px 14px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; cursor: pointer;">Cancel</button>
                <button type="button" value="ok" style="padding: 8px 14px; border: none; border-radius: 6px; background: #c62828; color: #fff; font-weight: 600; cursor: pointer;">${confirmLabel}</button>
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

// Delegated delete handler (bound once per page session)
if (!window._passDeleteDelegationBound) {
    window._passDeleteDelegationBound = true;
    document.addEventListener("click", async (e) => {
        const delBtn = e.target.closest(".btn-delete-pass-confirm");
        if (!delBtn) return;
        e.preventDefault();
        e.stopPropagation();

        const passId = delBtn.getAttribute("data-id");
        if (!passId) return;

        const ok = await confirmWidgetAction(
            "Delete Pass",
            "Are you sure you want to permanently delete this pass?",
            "Delete"
        );
        if (!ok) return;

        try {
            await updatePassStatus(passId, "deleted");
        } catch (err) {
            console.error("Failed to delete pass:", err);
            showWidgetToast("Failed to delete pass.", true);
        }
    });
}

// Global Edit Pass handler (used by pass cards and Admin History)
window.handleEditPass = async (passId) => {
    try {
        const passDoc = await getDoc(doc(db, "passes", passId));
        if (passDoc.exists()) {
            openFullEditPassModal(passId, passDoc.data());
        } else {
            showWidgetToast("Could not locate pass record.", true);
        }
    } catch (error) {
        console.error("Error fetching pass for edit:", error);
        showWidgetToast("Error loading pass data.", true);
    }
};