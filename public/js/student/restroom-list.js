// =====================================================================
// 🚻 RESTROOM SELECTION MODAL
// FILE: public/js/student/restroom-list.js
// =====================================================================

export function openRestroomSelectorModal(onSelectCallback) {
    // 1. Create or get the modal container
    let modalContainer = document.getElementById("restroom-selector-modal");
    if (!modalContainer) {
        modalContainer = document.createElement("div");
        modalContainer.id = "restroom-selector-modal";
        Object.assign(modalContainer.style, {
            position: "fixed", top: "0", left: "0", width: "100%", height: "100%",
            backgroundColor: "rgba(0, 0, 0, 0.6)", display: "flex",
            justifyContent: "center", alignItems: "center", zIndex: "9999"
        });
        document.body.appendChild(modalContainer);
    }

    // 2. Define the Restroom Options
    const restrooms = [
        "Junior High Hall Girls Restroom",
        "Junior High Hall Boys Restroom",
        "Gym Lobby Girls Restroom",
        "Gym Lobby Boys Restroom",
        "Office Lobby Girls Restroom",
        "Office Lobby Boys Restroom",
        "Auditorium Girls Restroom",
        "Auditorium Boys Restroom"
    ];

    // 3. Build the Modal UI
    modalContainer.innerHTML = `
        <div style="background: white; width: 90%; max-width: 500px; border-radius: 12px; display: flex; flex-direction: column; box-shadow: 0 10px 30px rgba(0,0,0,0.2); font-family: sans-serif; overflow: hidden;">
            
            <!-- Header -->
            <div style="background: var(--pirate-red, #ef1a14); color: white; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center;">
                <h2 style="margin: 0; font-size: 1.4rem;">Select a Restroom</h2>
                <button id="close-restroom-modal" style="background: transparent; border: none; color: white; font-size: 1.5rem; cursor: pointer;">✖</button>
            </div>

            <!-- Restroom Grid -->
            <div style="padding: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; max-height: 70vh; overflow-y: auto;">
                ${restrooms.map(room => {
                    // Auto-assign icons based on the name
                    const icon = room.includes("Girls") ? "🚺" : "🚹";
                    return `
                        <button class="restroom-select-btn" data-name="${room}" style="
                            padding: 15px; border: 2px solid #eee; border-radius: 8px; background: white;
                            cursor: pointer; text-align: left; font-size: 1rem; color: #333; font-weight: 600;
                            display: flex; align-items: center; gap: 10px; transition: all 0.2s;
                        " onmouseover="this.style.borderColor='#00bcd4'; this.style.backgroundColor='#f0fcfd';" 
                          onmouseout="this.style.borderColor='#eee'; this.style.backgroundColor='white';">
                            <span style="font-size: 1.5rem;">${icon}</span>
                            <span>${room}</span>
                        </button>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    modalContainer.style.display = "flex";

    // 4. Attach Event Listeners
    document.getElementById("close-restroom-modal").addEventListener("click", () => {
        modalContainer.style.display = "none";
    });

    document.querySelectorAll(".restroom-select-btn").forEach(btn => {
        btn.addEventListener("click", (evt) => {
            const selectedName = evt.currentTarget.getAttribute("data-name");
            modalContainer.style.display = "none";
            if (onSelectCallback) {
                // Pass back a standardized object just like the staff list does
                onSelectCallback({ id: selectedName, name: selectedName });
            }
        });
    });
}