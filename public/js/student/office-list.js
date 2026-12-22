// =====================================================================
// 🏢 OFFICE SELECTION MODAL
// FILE: public/js/student/office-list.js
// =====================================================================
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../firebase-config.js";

let cachedOfficeStaff = null; // Cache to prevent re-fetching from Firestore every time

// Escapes text for safe injection into HTML and data attributes
const escAttr = (val) => String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export async function openOfficeSelectorModal(onSelectCallback) {
    // 1. Create or get the modal container
    let modalContainer = document.getElementById("office-selector-modal");
    if (!modalContainer) {
        modalContainer = document.createElement("div");
        modalContainer.id = "office-selector-modal";
        Object.assign(modalContainer.style, {
            position: "fixed", top: "0", left: "0", width: "100%", height: "100%",
            backgroundColor: "rgba(0, 0, 0, 0.6)", display: "flex",
            justifyContent: "center", alignItems: "center", zIndex: "9999"
        });
        document.body.appendChild(modalContainer);
    }

    // Show loading state
    modalContainer.innerHTML = `<div style="background: white; padding: 30px; border-radius: 12px; font-family: sans-serif;">Loading Office Staff... ⏳</div>`;
    modalContainer.style.display = "flex";

    // 2. Fetch Office Staff from Firestore (use cache if available)
    if (!cachedOfficeStaff) {
        try {
            const usersRef = collection(db, "users");
            const q = query(usersRef, where("category", "in", [
                "Superintendent",
                "Principal",
                "HS Secretary",
                "Super. Secretary",
                "Director of Business"
            ]));

            const snapshot = await getDocs(q);
            cachedOfficeStaff = [];

            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                cachedOfficeStaff.push({ id: docSnap.id, ...data });
            });

            // Sort alphabetically by last name
            cachedOfficeStaff.sort((a, b) => {
                const nameA = a.lastName || "";
                const nameB = b.lastName || "";
                return nameA.localeCompare(nameB);
            });
        } catch (error) {
            console.error("Error fetching office staff:", error);
            modalContainer.innerHTML = `<div style="background: white; padding: 30px; border-radius: 12px; color: red;">Error loading staff. Please try again.</div>`;
            setTimeout(() => { modalContainer.style.display = "none"; }, 3000);
            return;
        }
    }

    // 3. Build the Modal UI (now includes data-displayname for exact Teacher/Admin routing)
    modalContainer.innerHTML = `
        <div style="background: white; width: 90%; max-width: 500px; border-radius: 12px; display: flex; flex-direction: column; box-shadow: 0 10px 30px rgba(0,0,0,0.2); font-family: sans-serif; overflow: hidden;">
            
            <!-- Header -->
            <div style="background: var(--pirate-red, #ef1a14); color: white; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center;">
                <h2 style="margin: 0; font-size: 1.4rem;">Select Office Staff</h2>
                <button id="close-office-modal" style="background: transparent; border: none; color: white; font-size: 1.5rem; cursor: pointer;">✖</button>
            </div>

            <!-- Staff Grid -->
            <div style="padding: 20px; display: grid; grid-template-columns: 1fr; gap: 12px; max-height: 70vh; overflow-y: auto;">
                ${cachedOfficeStaff.length > 0 ? cachedOfficeStaff.map((staff) => {
                    const firstName = staff.firstName || "";
                    const lastName = staff.lastName || "";
                    const formattedName = `${firstName} ${lastName}`.trim() || staff.displayName || "Office Staff";
                    const exactDisplayName = staff.displayName || formattedName;
                    const roleLabel = staff.category || "Office Staff";

                    return `
                        <button class="office-select-btn"
                            data-id="${escAttr(staff.id)}"
                            data-name="${escAttr(formattedName)}"
                            data-displayname="${escAttr(exactDisplayName)}"
                            style="
                                padding: 15px; border: 2px solid #eee; border-radius: 8px; background: white;
                                cursor: pointer; text-align: left; transition: all 0.2s; display: flex; flex-direction: column; gap: 4px;
                            "
                            onmouseover="this.style.borderColor='#9b59b6'; this.style.backgroundColor='#fdfaff';"
                            onmouseout="this.style.borderColor='#eee'; this.style.backgroundColor='white';">
                            <div style="font-size: 1.1rem; color: #333; font-weight: 600; display: flex; align-items: center; gap: 8px;">
                                <span>🏢</span> ${escAttr(formattedName)}
                            </div>
                            <div style="font-size: 0.85rem; color: #666; margin-left: 32px;">
                                ${escAttr(roleLabel)}
                            </div>
                        </button>
                    `;
                }).join("") : `<div style="text-align: center; color: #666; padding: 20px;">No office staff found.</div>`}
            </div>
        </div>
    `;

    // 4. Attach Event Listeners
    document.getElementById("close-office-modal").addEventListener("click", () => {
        modalContainer.style.display = "none";
    });

    document.querySelectorAll(".office-select-btn").forEach((btn) => {
        btn.addEventListener("click", (evt) => {
            const target = evt.currentTarget;
            const selectedData = {
                id: target.getAttribute("data-id"),
                name: target.getAttribute("data-name"),
                displayName: target.getAttribute("data-displayname") || target.getAttribute("data-name")
            };
            modalContainer.style.display = "none";
            if (onSelectCallback) onSelectCallback(selectedData);
        });
    });
}