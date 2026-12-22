// =====================================================================
// 💧 DRINK SELECTION MODAL
// FILE: public/js/student/drink-list.js
// =====================================================================

export function openDrinkSelectorModal(onSelectCallback) {
    // 1. Create or get the modal container
    let modalContainer = document.getElementById("drink-selector-modal");
    if (!modalContainer) {
        modalContainer = document.createElement("div");
        modalContainer.id = "drink-selector-modal";
        Object.assign(modalContainer.style, {
            position: "fixed", top: "0", left: "0", width: "100%", height: "100%",
            backgroundColor: "rgba(0, 0, 0, 0.6)", display: "flex",
            justifyContent: "center", alignItems: "center", zIndex: "9999"
        });
        document.body.appendChild(modalContainer);
    }

    // 2. Define the Drink Options
    const fountains = [
        "Junior High Hall Drinking Fountain",
        "Guidance Hall Drinking Fountain",
        "Gym Lobby Drinking Fountain",
        // 🌟 UPDATED: Changed Band/Gym to Band-Gym to prevent Firestore path crashes
        "Band-Gym Drinking Fountain", 
        "Office Lobby Drinking Fountain",
        "Drinking Fountain by Room 108",
        "Auditorium Lobby Drinking Fountain"
    ];

    // 3. Build the Modal UI
    modalContainer.innerHTML = `
        <div style="background: white; width: 90%; max-width: 500px; border-radius: 12px; display: flex; flex-direction: column; box-shadow: 0 10px 30px rgba(0,0,0,0.2); font-family: sans-serif; overflow: hidden;">
            
            <!-- Header -->
            <div style="background: var(--pirate-red, #ef1a14); color: white; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center;">
                <h2 style="margin: 0; font-size: 1.4rem;">Select a Drinking Fountain</h2>
                <button id="close-drink-modal" style="background: transparent; border: none; color: white; font-size: 1.5rem; cursor: pointer;">✖</button>
            </div>

            <!-- Fountains Grid -->
            <div style="padding: 20px; display: grid; grid-template-columns: 1fr; gap: 12px; max-height: 70vh; overflow-y: auto;">
                ${fountains.map(fountain => {
                    return `
                        <button class="drink-select-btn" data-name="${fountain}" style="
                            padding: 15px; border: 2px solid #eee; border-radius: 8px; background: white;
                            cursor: pointer; text-align: left; font-size: 1rem; color: #333; font-weight: 600;
                            display: flex; align-items: center; gap: 10px; transition: all 0.2s;
                        " onmouseover="this.style.borderColor='#3498db'; this.style.backgroundColor='#f0f8ff';" 
                          onmouseout="this.style.borderColor='#eee'; this.style.backgroundColor='white';">
                            <span style="font-size: 1.5rem;">💧</span>
                            <span>${fountain}</span>
                        </button>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    modalContainer.style.display = "flex";

    // 4. Attach Event Listeners
    document.getElementById("close-drink-modal").addEventListener("click", () => {
        modalContainer.style.display = "none";
    });

    document.querySelectorAll(".drink-select-btn").forEach(btn => {
        btn.addEventListener("click", (evt) => {
            const selectedName = evt.currentTarget.getAttribute("data-name");
            modalContainer.style.display = "none";
            if (onSelectCallback) {
                // Pass back a standardized object
                onSelectCallback({ id: selectedName, name: selectedName });
            }
        });
    });
}