// =====================================================================
// 🏴‍☠️ PASS FLOW MODAL UI & PAYLOAD BUILDER
// FILE: public/js/student/pass-flow-modal.js
// =====================================================================
// Companion helper for pass-flow.js & pass-flow-handlers.js.
// Handles the Pirate Silver checking/error modal and builds the
// standardized set-name Firestore pass payload.
// =====================================================================
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { isComplexPass } from "../../settings.js";

/**
 * Builds the standardized set-name Firestore pass payload shared across
 * normal passes, restricted passes, and waitlist passes.
 */
export function buildPassPayload(origin, destination, originExact, destExact, destCategory, user, status = "pending") {
    const requiresCheckIn = isComplexPass(destCategory, destination);
    const isNoCheckIn = !requiresCheckIn;
    const resolvedTargetTeacher = requiresCheckIn ? destExact : "No Receiving Teacher";
    const studentDisplay = user.displayName || user.email || "Student";

    return {
        createdAt: serverTimestamp(),
        destination: destination,
        destinationRoom: destination,
        destinationCategory: destCategory || destination,
        destinationTeacher: resolvedTargetTeacher,
        targetTeacher: resolvedTargetTeacher,
        origin: origin,
        originRoom: origin,
        originTeacher: originExact,
        requiresCheckIn: requiresCheckIn,
        isNoCheckIn: isNoCheckIn,
        initiatedBy: "student",
        senderName: studentDisplay,
        studentName: studentDisplay,
        studentDisplayName: studentDisplay,
        studentEmail: user.email,
        studentId: user.email,
        uiLocation: "pass_section",
        status: status,
        type: "standard"
    };
}

/**
 * Displays the Pirate Silver thinking/status overlay modal.
 * @param {Function} onCancelClick - Callback invoked if the user taps Cancel.
 */
export function showCheckingModal(onCancelClick = null) {
    let modal = document.getElementById("pass-check-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "pass-check-modal";
        Object.assign(modal.style, {
            position: "fixed", top: "0", left: "0", width: "100%", height: "100%",
            backgroundColor: "rgba(0, 0, 0, 0.6)", display: "flex",
            justifyContent: "center", alignItems: "center", zIndex: "9999"
        });

        modal.innerHTML = `
            <div style="background: var(--pirate-silver, #ced0d0); width: 25%; min-width: 300px; padding: 30px; border-radius: 12px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 2px solid var(--text-dark, #1a1a1a);">
                <img src="./Pirate-Pass-Think.gif" onerror="this.onerror=null;this.src='/public/Pirate-Pass-Think.gif';" alt="Thinking..." style="width: 100px; height: 100px; margin-bottom: 20px; border-radius: 50%;">
                
                <h2 id="pass-check-text" style="color: var(--pirate-red, #ef1a14); font-size: 1.4rem; margin-bottom: 25px; line-height: 1.4;">
                    Initializing...
                </h2>
                
                <button id="btn-cancel-check" style="background: var(--text-dark, #1a1a1a); color: var(--text-light, #ffffff); border: none; padding: 10px 20px; font-size: 1rem; border-radius: 6px; cursor: pointer;">
                    Cancel
                </button>
            </div>
        `;
        document.body.appendChild(modal);
    }

    const cancelBtn = document.getElementById("btn-cancel-check");
    if (cancelBtn) {
        cancelBtn.innerText = "Cancel";
        cancelBtn.style.background = "var(--text-dark, #1a1a1a)";
        cancelBtn.onclick = () => {
            closeModal();
            if (typeof onCancelClick === "function") onCancelClick();
        };
    }

    modal.style.display = "flex";
}

/**
 * Updates the status headline inside the checking modal.
 */
export function updateModalText(text) {
    const textEl = document.getElementById("pass-check-text");
    if (textEl) textEl.innerText = text;
}

/**
 * Transitions the checking modal into an error or blind-notice state with a red action button.
 */
export function showModalError(errorMessage, buttonLabel = "Ok", onButtonClick = null) {
    const textEl = document.getElementById("pass-check-text");
    const cancelBtn = document.getElementById("btn-cancel-check");

    if (textEl) textEl.innerText = errorMessage;

    if (cancelBtn) {
        cancelBtn.innerText = buttonLabel;
        cancelBtn.style.background = "var(--pirate-red, #ef1a14)";
        cancelBtn.onclick = () => {
            if (typeof onButtonClick === "function") {
                onButtonClick();
            } else {
                closeModal();
            }
        };
    }
}

/**
 * Removes the Pirate Silver checking modal from the DOM.
 */
export function closeModal() {
    const modal = document.getElementById("pass-check-modal");
    if (modal) modal.remove();
}