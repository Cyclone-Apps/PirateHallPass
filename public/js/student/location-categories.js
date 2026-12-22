// =====================================================================
// 📍 CATEGORY BUTTON GENERATOR & UI SELECTION
// FILE: public/js/student/location-categories.js
// =====================================================================
import { openStaffSelectorModal } from "./staff-list.js";
import { openRestroomSelectorModal } from "./restroom-list.js";
import { openDrinkSelectorModal } from "./drink-list.js";
import { openOfficeSelectorModal } from "./office-list.js";
import { setPassLocation } from "./pass-flow.js";

// Lightweight non-blocking toast for unavailable features (avoids alert())
function showCategoryNotice(message) {
    let toast = document.getElementById("category-notice-toast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "category-notice-toast";
        Object.assign(toast.style, {
            position: "fixed", bottom: "24px", left: "50%", transform: "translateX(-50%)",
            background: "#1e293b", color: "#fff", padding: "12px 20px", borderRadius: "10px",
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
    }, 3000);
}

export function renderLocationCategories() {
    const originContainer = document.getElementById("origin-categories");
    const destinationContainer = document.getElementById("destination-categories");

    if (!originContainer || !destinationContainer) return;

    const updateVisuals = (clickedBtn, type, selectedName) => {
        const container = type === "origin" ? originContainer : destinationContainer;

        container.querySelectorAll(".category-btn").forEach((b) => {
            b.setAttribute("data-selected", "false");
            b.style.backgroundColor = "#fff";
            b.style.borderColor = "#eee";

            const subLabel = b.querySelector(".sub-label");
            if (subLabel) subLabel.style.display = "none";

            const popupInd = b.querySelector(".popup-indicator");
            if (popupInd) popupInd.style.display = "block";
        });

        clickedBtn.setAttribute("data-selected", "true");
        clickedBtn.style.backgroundColor = "#e8f0fe";
        clickedBtn.style.borderColor = "#4285f4";

        const originalLabel = clickedBtn.getAttribute("data-label");
        if (selectedName && selectedName !== originalLabel) {
            const subLabel = clickedBtn.querySelector(".sub-label");
            if (subLabel) {
                subLabel.innerText = selectedName;
                subLabel.style.display = "block";
            }

            const popupInd = clickedBtn.querySelector(".popup-indicator");
            if (popupInd) popupInd.style.display = "none";
        }
    };

    const originCategories = [
        { label: "Staff", icon: "👨‍🏫", hasPopup: true, color: "#4285f4" },
        { label: "Office", icon: "🏢", hasPopup: true, color: "#9b59b6" },
        { label: "Guidance (Mauss)", icon: "🧭", hasPopup: false, color: "#f39c12" }
    ];

    const destinationCategories = [
        { label: "Staff", icon: "👨‍🏫", hasPopup: true, color: "#4285f4" },
        { label: "Restroom", icon: "🚻", hasPopup: true, color: "#00bcd4" },
        { label: "Drink", icon: "💧", hasPopup: true, color: "#3498db" },
        { label: "Office", icon: "🏢", hasPopup: true, color: "#9b59b6" },
        { label: "Locker", icon: "🎒", hasPopup: false, color: "#e67e22" },
        { label: "Guidance (Mauss)", icon: "🧭", hasPopup: false, color: "#f39c12" },
        { label: "Nurse", icon: "🩺", hasPopup: false, color: "#e74c3c" },
        { label: "Library", icon: "📚", hasPopup: false, color: "#2ecc71" },
        { label: "Elementary", icon: "🏫", hasPopup: false, color: "#16a085" },
        { label: "Tardy", icon: "⏰", hasPopup: false, color: "var(--pirate-red, #ef1a14)" }
    ];

    const buildButtonHTML = (cat, type) => `
        <button 
            class="category-btn" 
            data-type="${type}" 
            data-label="${cat.label}" 
            data-popup="${cat.hasPopup}"
            data-selected="false"
            style="
                display: flex; align-items: center; justify-content: space-between;
                width: 100%; padding: 8px 12px; border: 2px solid #eee; border-radius: 8px;
                background: #fff; cursor: pointer; transition: all 0.2s ease;
                font-size: 0.95rem; font-weight: 600; color: #333; text-align: left;
            "
            onmouseover="if(this.getAttribute('data-selected') !== 'true') { this.style.borderColor='${cat.color}'; this.style.backgroundColor='#f9f9f9'; }"
            onmouseout="if(this.getAttribute('data-selected') !== 'true') { this.style.borderColor='#eee'; this.style.backgroundColor='#fff'; }"
        >
            <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.25rem;">${cat.icon}</span>
                <div style="display: flex; flex-direction: column;">
                    <span>${cat.label}</span>
                    <span class="sub-label" style="font-size: 0.75rem; color: #4285f4; font-weight: 700; display: none; margin-top: 1px;"></span>
                </div>
            </div>
            ${cat.hasPopup ? `<span class="popup-indicator" style="color: #aaa; font-size: 0.8rem;">➕ Options</span>` : ``}
        </button>
    `;

    originContainer.innerHTML = originCategories.map((cat) => buildButtonHTML(cat, "origin")).join("");
    destinationContainer.style.gridTemplateColumns = "1fr 1fr";
    destinationContainer.innerHTML = destinationCategories.map((cat) => buildButtonHTML(cat, "destination")).join("");

    document.querySelectorAll(".category-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();

            const clickedBtn = e.currentTarget;
            const label = (clickedBtn.getAttribute("data-label") || "").trim();
            const needsPopup = clickedBtn.getAttribute("data-popup") === "true";
            const type = clickedBtn.getAttribute("data-type");

            console.log("Category clicked:", label, "Type:", type);

            // Under construction intercept for Tardy
            if (label.toLowerCase() === "tardy") {
                showCategoryNotice("⏰ Tardy passes are still under construction and not ready to be used yet.");
                return;
            }

            if (needsPopup) {
                const modalMap = {
                    "Staff": openStaffSelectorModal,
                    "Restroom": openRestroomSelectorModal,
                    "Drink": openDrinkSelectorModal,
                    "Office": openOfficeSelectorModal
                };

                if (modalMap[label]) {
                    modalMap[label]((selected) => {
                        updateVisuals(clickedBtn, type, selected.name);
                        // Pass category (4th arg) so 2-stage vs 4-stage & capacity are category-driven!
                        setPassLocation(type, selected.name, selected.displayName || null, label);
                    });
                }
            } else {
                updateVisuals(clickedBtn, type, label);
                // Direct categories use their own label as both name and category
                setPassLocation(type, label, label, label);
            }
        });
    });
}