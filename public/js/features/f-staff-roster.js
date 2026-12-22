// public/js/features/f-staff-roster.js
import { db } from "../firebase-config.js";
import { collection, doc, setDoc, deleteDoc, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Keep a local copy of the staff list available for other modules
export let activeStaffList = [];

export function initStaffRoster() {
    listenToTeacherRoster();
    bindRosterEvents();
}

function bindRosterEvents() {
    // 1. Modal Toggles & Button Clicks
    document.addEventListener("click", async (e) => {
        if (e.target.closest("#btn-open-teacher-management")) {
            document.getElementById("teacher-management-modal")?.classList.remove("hidden");
        }
        if (e.target.id === "close-teacher-management-modal") {
            document.getElementById("teacher-management-modal")?.classList.add("hidden");
        }
        if (e.target.id === "btn-open-add-teacher") {
            document.getElementById("add-teacher-modal")?.classList.remove("hidden");
        }
        if (e.target.id === "btn-cancel-new-teacher" || e.target.id === "close-add-teacher-modal") {
            document.getElementById("add-teacher-modal")?.classList.add("hidden");
        }

        // 2. Add New Teacher Manually
        if (e.target.id === "btn-save-new-teacher") {
            const firstName = document.getElementById("new-teacher-fname").value.trim();
            const lastName = document.getElementById("new-teacher-lname").value.trim();
            const email = document.getElementById("new-teacher-email").value.trim().toLowerCase();
            
            if (!firstName || !lastName || !email) {
                return alert("Please fill out First Name, Last Name, and Email.");
            }
            
            const fullName = `${firstName} ${lastName}`;
            e.target.innerText = "Saving...";
            
            try {
                // Default new staff to "Staff" category
                await setDoc(doc(db, "users", email), { 
                    displayName: fullName, 
                    email: email, 
                    role: "teacher",
                    category: "Staff" 
                }, { merge: true });
                
                document.getElementById("new-teacher-fname").value = "";
                document.getElementById("new-teacher-lname").value = "";
                document.getElementById("new-teacher-email").value = "";
                document.getElementById("add-teacher-modal")?.classList.add("hidden");
                
                alert("Teacher successfully added to the database!");
            } catch (err) { 
                alert("Error adding teacher."); 
                console.error("Save error:", err);
            }
            
            e.target.innerText = "Save Teacher";
        }

        // 3. Delete Staff Member
        const deleteBtn = e.target.closest(".btn-delete-staff");
        if (deleteBtn) {
            const uid = deleteBtn.dataset.uid;
            const staffName = deleteBtn.dataset.name;

            if (confirm(`Are you sure you want to completely remove ${staffName}? This cannot be undone.`)) {
                try {
                    await deleteDoc(doc(db, "users", uid));
                } catch (err) {
                    console.error("Error deleting staff:", err);
                    alert("Failed to delete staff member.");
                }
            }
        }
    });

    // 4. Live Search & Inputs
    const searchInput = document.getElementById("input-search-teachers");
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            const term = e.target.value.toLowerCase();
            document.querySelectorAll(".staff-roster-row").forEach(row => {
                const rowText = Array.from(row.querySelectorAll("input, select, td")).map(el => el.value || el.innerText).join(" ").toLowerCase();
                row.style.display = rowText.includes(term) ? "" : "none";
            });
        });
    }

    const tbodyElement = document.getElementById("teacher-roster-table-body");
    if (tbodyElement) {
        tbodyElement.addEventListener("change", async (e) => {
            
            // --- Admin Toggle Logic ---
            if (e.target.classList.contains("teacher-admin-toggle")) {
                const docId = e.target.closest("tr").dataset.uid; 
                const grantAdmin = e.target.checked;
                
                if (!docId) {
                    alert("Error: Cannot update role. Document ID missing.");
                    e.target.checked = !grantAdmin; 
                    return;
                }

                try {
                    await setDoc(doc(db, "users", docId), { role: grantAdmin ? "admin" : "teacher" }, { merge: true });
                } catch (err) {
                    e.target.checked = !grantAdmin; 
                }
            }

            // --- Title Edit Logic ---
            if (e.target.classList.contains("teacher-title-select")) {
                const uid = e.target.getAttribute("data-uid");
                const newTitle = e.target.value;
                
                e.target.style.borderColor = "#0277bd";
                try {
                    await setDoc(doc(db, "users", uid), { title: newTitle }, { merge: true });
                    e.target.style.borderColor = "green";
                } catch (err) { e.target.style.borderColor = "red"; }
            }

            // --- Category Edit Logic ---
            if (e.target.classList.contains("teacher-category-select")) {
                const uid = e.target.getAttribute("data-uid");
                const newCategory = e.target.value;
                
                e.target.style.borderColor = "#0277bd";
                try {
                    await setDoc(doc(db, "users", uid), { category: newCategory }, { merge: true });
                    e.target.style.borderColor = "green";
                } catch (err) { e.target.style.borderColor = "red"; }
            }

            // --- First Name Edit Logic ---
            if (e.target.classList.contains("teacher-fname-input")) {
                const uid = e.target.getAttribute("data-uid");
                const newFName = e.target.value.trim();
                const row = e.target.closest("tr");
                const currentLName = row.querySelector(".teacher-lname-input").value.trim();
                
                e.target.style.borderColor = "#0277bd";
                try {
                    await setDoc(doc(db, "users", uid), { 
                        firstName: newFName,
                        displayName: `${newFName} ${currentLName}`.trim(),
                        manualNameOverride: true
                    }, { merge: true });
                    e.target.style.borderColor = "green";
                } catch (err) { e.target.style.borderColor = "red"; }
            }

            // --- Last Name Edit Logic ---
            if (e.target.classList.contains("teacher-lname-input")) {
                const uid = e.target.getAttribute("data-uid");
                const newLName = e.target.value.trim();
                const row = e.target.closest("tr");
                const currentFName = row.querySelector(".teacher-fname-input").value.trim();
                
                e.target.style.borderColor = "#0277bd";
                try {
                    await setDoc(doc(db, "users", uid), { 
                        lastName: newLName,
                        displayName: `${currentFName} ${newLName}`.trim(),
                        manualNameOverride: true
                    }, { merge: true });
                    e.target.style.borderColor = "green";
                } catch (err) { e.target.style.borderColor = "red"; }
            }
        });
    }
}

// ==========================================
// 📋 1. LIVE TEACHER ROSTER UI
// ==========================================
function listenToTeacherRoster() {
    const tbody = document.getElementById("teacher-roster-table-body");
    if (!tbody) return;

    const tableElement = tbody.closest("table");
    if (tableElement && !document.getElementById("btn-open-add-teacher")) {
        tableElement.insertAdjacentHTML('beforebegin', `
            <div style="display: flex; justify-content: flex-end; margin-bottom: 15px;">
                <button id="btn-open-add-teacher" style="background: #0277bd; color: white; border: none; padding: 10px 20px; border-radius: 4px; cursor: pointer; font-weight: bold; box-shadow: 0 2px 5px rgba(0,0,0,0.2);">
                    ➕ Manually Add Teacher
                </button>
            </div>
        `);
    }

    const q = query(collection(db, "users"), where("role", "in", ["teacher", "admin"]));
    
    onSnapshot(q, (snapshot) => {
        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="7" style="padding: 20px; text-align: center; color: #888;">No staff records found.</td></tr>';
            return;
        }

        activeStaffList = [];
        snapshot.forEach(docSnap => {
            const data = docSnap.data();
            data.id = docSnap.id; 
            activeStaffList.push(data);
        });

        let html = "";
        let datalistHTML = ""; 

        activeStaffList.forEach(data => {
            const firstName = data.firstName || "";
            const lastName = data.lastName || "";
            const email = data.email || data.id;
            const isAdmin = data.role === "admin";
            let currentTitle = data.title || "";
            let currentCategory = data.category || "Staff"; // Default to "Staff"

            datalistHTML += `<option value="${data.displayName || firstName}">`;

            const fnameInput = `<input type="text" class="teacher-fname-input" data-uid="${data.id}" value="${firstName}" style="padding: 6px; border-radius: 4px; border: 1px solid #ccc; width: 100%; max-width: 120px; outline: none;" />`;
            const lnameInput = `<input type="text" class="teacher-lname-input" data-uid="${data.id}" value="${lastName}" style="padding: 6px; border-radius: 4px; border: 1px solid #ccc; width: 100%; max-width: 120px; outline: none;" />`;

            // Title Dropdown
            const titleOptions = ["", "Mr.", "Mrs.", "Ms.", "Miss.", "Dr.", "Coach"];
            let titleDropdown = `<select class="teacher-title-select" data-uid="${data.id}" style="padding: 6px; border-radius: 4px; border: 1px solid #ccc; width: 100%; max-width: 80px; outline: none; text-align: center;">`;
            titleOptions.forEach(opt => {
                titleDropdown += `<option value="${opt}" ${currentTitle === opt ? "selected" : ""}>${opt === "" ? "--" : opt}</option>`;
            });
            titleDropdown += `</select>`;

            // Category Dropdown
            const categoryOptions = ["Staff", "Superintendent", "Principal", "Guidance", "HS Secretary", "Super. Secretary", "Director of Business", "Do Not Display"];
            let categoryDropdown = `<select class="teacher-category-select" data-uid="${data.id}" style="padding: 6px; border-radius: 4px; border: 1px solid #ccc; width: 100%; max-width: 150px; outline: none;">`;
            categoryOptions.forEach(opt => {
                categoryDropdown += `<option value="${opt}" ${currentCategory === opt ? "selected" : ""}>${opt}</option>`;
            });
            categoryDropdown += `</select>`;

            const checkboxHTML = `<div style="text-align: center;"><input type="checkbox" class="teacher-admin-toggle" data-email="${email}" ${isAdmin ? "checked" : ""} style="width: 18px; height: 18px; cursor: pointer;" /></div>`;
            
            // Delete Button
            const deleteHTML = `<button class="btn-delete-staff" data-uid="${data.id}" data-name="${firstName} ${lastName}" style="background: transparent; border: none; cursor: pointer; font-size: 1.2rem; color: #d32f2f;" title="Delete Staff">🗑️</button>`;

           html += `
                <tr class="staff-roster-row" data-uid="${data.id}" style="border-bottom: 1px solid #eee; transition: background 0.2s;" onmouseover="this.style.background='#f9f9f9'" onmouseout="this.style.background='white'">
                    <td style="padding: 12px;">${fnameInput}</td>
                    <td style="padding: 12px;">${lnameInput}</td>
                    <td style="padding: 12px; color: #666; font-size: 0.9rem;">${email}</td>
                    <td style="padding: 12px; text-align: center;">${titleDropdown}</td>
                    <td style="padding: 12px; text-align: center;">${categoryDropdown}</td>
                    <td style="padding: 12px; text-align: center;">${checkboxHTML}</td>
                    <td style="padding: 12px; text-align: center;">${deleteHTML}</td>
                </tr>
            `;
        });
        
        tbody.innerHTML = html;
        const datalist = document.getElementById("staff-list-options");
        if (datalist) datalist.innerHTML = datalistHTML;
    });
}