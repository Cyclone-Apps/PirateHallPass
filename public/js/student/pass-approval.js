// =====================================================================
// 🧑‍🏫 TEACHER APPROVAL SCREEN
// FILE: public/js/student/pass-approval.js
// =====================================================================

/**
 * Renders the approval UI strictly within the "Working Area" 
 * upper-left quadrant of the student dashboard.
 */
export function renderPassApprovalScreen(student, origin, destination, onApprove, onCancel) {
    const flowContainer = document.getElementById("pass-creation-flow");
    const originPanel = document.getElementById("origin-selection");
    const destPanel = document.getElementById("destination-selection");

    if (!flowContainer) return;

    // 1. Hide the selection panels so we can take over their space
    if (originPanel) originPanel.style.display = "none";
    if (destPanel) destPanel.style.display = "none";

    // 2. Create the new Approval Panel
    const approvalPanel = document.createElement("div");
    approvalPanel.id = "approval-panel";
    // Force it to span across both columns in the top row
    approvalPanel.style.gridColumn = "span 2";
    approvalPanel.style.height = "100%";
    approvalPanel.style.minHeight = "0"; // Ensures it can shrink if needed

    approvalPanel.innerHTML = `
        <div id="approval-inner-box" style="background: #fff; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); border: 4px solid var(--pirate-red, #c62828); padding: 15px 20px; display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; height: 100%; box-sizing: border-box;">
            
            <div id="approval-header-text" style="color: #c62828; font-size: 1.2rem; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; text-align: center;">
                ✋ Hand iPad to Teacher
            </div>

            <!-- Massive Student Name -->
            <h1 style="font-size: 3.5rem; margin: 0; color: #111; line-height: 1; text-align: center; font-weight: 900;">
                ${student.name}
            </h1>

            <!-- Origin & Destination -->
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

            <!-- Action Buttons -->
            <div id="approval-action-buttons" style="display: flex; gap: 15px; width: 100%; justify-content: center; align-items: stretch; margin-top: 10px;">
                <button id="btn-approve-pass" style="background: var(--pirate-red, #c62828); color: white; border: none; padding: 15px 30px; font-size: 2rem; font-weight: bold; border-radius: 12px; cursor: pointer; flex: 2; box-shadow: 0 4px 10px rgba(198, 40, 40, 0.3);">
                    ✅ APPROVE
                </button>
                <button id="btn-reject-pass" style="background: #111; color: white; border: none; padding: 15px 20px; font-size: 1.5rem; font-weight: bold; border-radius: 12px; cursor: pointer; flex: 1;">
                    ❌ REJECT
                </button>
            </div>
            
            <div id="approval-cancel-container" style="width: 100%; text-align: center; margin-top: 5px;">
                <button id="btn-cancel-pass" style="background: none; border: none; color: #999; font-size: 1rem; text-decoration: underline; cursor: pointer;">
                    Cancel (I changed my mind)
                </button>
            </div>

        </div>
    `;

    // 3. Inject the panel right after the (hidden) start button container
    const startBtn = document.getElementById("start-pass-container");
    if (startBtn) {
        startBtn.insertAdjacentElement('afterend', approvalPanel);
    } else {
        flowContainer.prepend(approvalPanel);
    }

    // 4. Button Event Listeners
    document.getElementById("btn-approve-pass").addEventListener("click", () => {
        if(onApprove) onApprove();
    });

    const closeAndCancel = () => {
        // Remove this panel
        approvalPanel.remove();
        // Un-hide the original panels
        if (originPanel) originPanel.style.display = "flex";
        if (destPanel) destPanel.style.display = "flex";
        
        if(onCancel) onCancel();
    };

    document.getElementById("btn-reject-pass").addEventListener("click", closeAndCancel);
    document.getElementById("btn-cancel-pass").addEventListener("click", closeAndCancel);
}