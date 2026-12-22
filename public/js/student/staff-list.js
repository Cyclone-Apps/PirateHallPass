// =====================================================================
// 👨‍🏫 STAFF SELECTION MODAL
// FILE: public/js/student/staff-list.js
// =====================================================================
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../firebase-config.js"; 

let cachedStaffData = null; // Cache to prevent re-fetching from Firestore every time

/**
 * Fetches staff from Firestore and opens the selection modal.
 * @param {Function} onSelectCallback - Function to run when a staff member is selected.
 */
export async function openStaffSelectorModal(onSelectCallback) {
    // 1. Create or get the modal container
    let modalContainer = document.getElementById("staff-selector-modal");
    if (!modalContainer) {
        modalContainer = document.createElement("div");
        modalContainer.id = "staff-selector-modal";
        Object.assign(modalContainer.style, {
            position: "fixed", top: "0", left: "0", width: "100%", height: "100%",
            backgroundColor: "rgba(0, 0, 0, 0.6)", display: "flex",
            justifyContent: "center", alignItems: "center", zIndex: "9999"
        });
        document.body.appendChild(modalContainer);
    }

    // Show loading state
    modalContainer.innerHTML = `<div style="background: white; padding: 30px; border-radius: 12px; font-family: sans-serif;">Loading Staff... ⏳</div>`;
    modalContainer.style.display = "flex";

    // 2. Fetch and group data (use cache if available)
    if (!cachedStaffData) {
        try {
            const usersRef = collection(db, "users");
            // Query everyone who is NOT a student
            const q = query(usersRef, where("role", "!=", "student"));
            const snapshot = await getDocs(q);
            
            const rawStaff = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                // We only need them to have a last name to be listed
                if (data.lastName) {
                    rawStaff.push({ id: doc.id, ...data });
                }
            });

            // Group by the first letter of the last name
            cachedStaffData = {};
            rawStaff.forEach(staff => {
                const firstLetter = staff.lastName.charAt(0).toUpperCase();
                if (!cachedStaffData[firstLetter]) cachedStaffData[firstLetter] = [];
                cachedStaffData[firstLetter].push(staff);
            });

            // Sort names alphabetically within each letter group
            Object.keys(cachedStaffData).forEach(letter => {
                cachedStaffData[letter].sort((a, b) => a.lastName.localeCompare(b.lastName));
            });

        } catch (error) {
            console.error("Error fetching staff:", error);
            modalContainer.innerHTML = `<div style="background: white; padding: 30px; border-radius: 12px; color: red;">Error loading staff. Please try again.</div>`;
            setTimeout(() => modalContainer.style.display = "none", 3000);
            return;
        }
    }

    // 3. Extract the letters that actually have staff associated with them
    const activeLetters = Object.keys(cachedStaffData).sort();

    // 4. Build the Modal UI
    modalContainer.innerHTML = `
        <div style="background: white; width: 90%; max-width: 600px; max-height: 85vh; border-radius: 12px; display: flex; flex-direction: column; box-shadow: 0 10px 30px rgba(0,0,0,0.2); font-family: sans-serif; overflow: hidden;">
            
            <!-- Header -->
            <div style="background: var(--pirate-red, #ef1a14); color: white; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center;">
                <h2 style="margin: 0; font-size: 1.4rem;">Select a Staff Member</h2>
                <button id="close-staff-modal" style="background: transparent; border: none; color: white; font-size: 1.5rem; cursor: pointer;">✖</button>
            </div>

            <!-- Alphabet Ribbon -->
            <div id="alphabet-ribbon" style="display: flex; flex-wrap: wrap; gap: 8px; padding: 15px 20px; background: #f9f9f9; border-bottom: 1px solid #ddd;">
                ${activeLetters.map(letter => `
                    <button class="letter-btn" data-letter="${letter}" style="
                        width: 40px; height: 40px; border-radius: 6px; border: 1px solid #ccc; 
                        background: white; font-weight: bold; font-size: 1.1rem; cursor: pointer;
                        transition: all 0.2s; color: #333;
                    ">${letter}</button>
                `).join('')}
            </div>

            <!-- Staff List Container -->
            <div id="staff-list-display" style="padding: 20px; overflow-y: auto; flex-grow: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div style="grid-column: 1 / -1; color: #666; text-align: center; padding: 20px; font-style: italic;">
                    Select a letter above to view staff.
                </div>
            </div>
        </div>
    `;

    // 5. Attach Event Listeners
    document.getElementById("close-staff-modal").addEventListener("click", () => {
        modalContainer.style.display = "none";
    });

    const staffDisplay = document.getElementById("staff-list-display");
    const letterButtons = modalContainer.querySelectorAll(".letter-btn");

    letterButtons.forEach(btn => {
        btn.addEventListener("click", (e) => {
            // Highlight active letter
            letterButtons.forEach(b => { b.style.backgroundColor = "white"; b.style.color = "#333"; b.style.borderColor = "#ccc"; });
            e.target.style.backgroundColor = "var(--pirate-red, #ef1a14)";
            e.target.style.color = "white";
            e.target.style.borderColor = "var(--pirate-red, #ef1a14)";

            const letter = e.target.getAttribute("data-letter");
            const staffInGroup = cachedStaffData[letter];

            // Render staff buttons using Title + Last Name
            staffDisplay.innerHTML = staffInGroup.map(staff => {
                const titleString = staff.title ? `${staff.title} ` : "";
                const formattedName = `${titleString}${staff.lastName}`;
                
                // 🌟 NEW: Grab the exact database displayName (Fallback to formattedName just in case)
                const exactDisplayName = staff.displayName || formattedName;
                
                return `
                    <button class="staff-select-btn" 
                        data-id="${staff.id}" 
                        data-name="${formattedName}" 
                        data-displayname="${exactDisplayName}" 
                        style="
                            padding: 12px; border: 2px solid #eee; border-radius: 8px; background: white;
                            cursor: pointer; text-align: left; font-size: 1rem; color: #333; transition: all 0.2s;
                        " onmouseover="this.style.borderColor='#4285f4'" onmouseout="this.style.borderColor='#eee'">
                        👤 ${formattedName}
                    </button>
                `;
            }).join('');

            // Listen for staff selection
            document.querySelectorAll(".staff-select-btn").forEach(staffBtn => {
                staffBtn.addEventListener("click", (evt) => {
                    const btn = evt.currentTarget;
                    const selectedData = {
                        id: btn.getAttribute("data-id"),
                        name: btn.getAttribute("data-name"),
                        // 🌟 NEW: Pass the exact database name back to the flow engine!
                        displayName: btn.getAttribute("data-displayname") 
                    };
                    modalContainer.style.display = "none";
                    if (onSelectCallback) onSelectCallback(selectedData);
                });
            });
        });
    });
}