// =====================================================================
// ✏️ EDIT PASS MODAL & TEACHER FIX ISSUES CONTROLLER
// FILE: public/js/features/f-edit-pass.js
// =====================================================================
import { renderPassList } from "../modules/ui-widgets.js";
import { showWidgetToast, confirmWidgetAction } from "../modules/ui-widgets/widget-dialogs.js";
import { updatePassStatus } from "../modules/pass-engine.js";
import { db } from "../firebase-config.js";
import { isComplexPass } from "../../settings.js";
import {
    collection,
    doc,
    getDocs,
    updateDoc,
    deleteDoc,
    Timestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Standardized set-name locations matching Student UI & settings.js (0 DB reads)
const COMPLEX_LOCATIONS = ["Guidance (Mauss)", "Nurse", "Library", "Elementary"];
const SIMPLE_LOCATIONS = {
    Restroom: [
        "Junior High Hall Girls Restroom", "Junior High Hall Boys Restroom",
        "Gym Lobby Girls Restroom", "Gym Lobby Boys Restroom",
        "Office Lobby Girls Restroom", "Office Lobby Boys Restroom",
        "Auditorium Girls Restroom", "Auditorium Boys Restroom"
    ],
    Drink: [
        "Junior High Hall Drinking Fountain", "Guidance Hall Drinking Fountain",
        "Gym Lobby Drinking Fountain", "Band-Gym Drinking Fountain",
        "Office Lobby Drinking Fountain", "Drinking Fountain by Room 108",
        "Auditorium Lobby Drinking Fountain"
    ],
    Locker: ["Locker"]
};
const OFFICE_ROLES = new Set(["Superintendent", "Principal", "HS Secretary", "Super. Secretary", "Director of Business"]);

// Session cache to avoid re-scanning `users` on every Edit click
let cachedDirectory = null;

const esc = (v) => String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

async function getUserDirectory() {
    if (cachedDirectory) return cachedDirectory;

    const snap = await getDocs(collection(db, "users"));
    const students = [];
    const staff = [];

    snap.forEach((docSnap) => {
        const d = docSnap.data();
        const email = d.email || (docSnap.id.includes("@") ? docSnap.id : "");

        if (d.role === "student") {
            const name = d.displayName || `${d.firstName || ""} ${d.lastName || ""}`.trim() || email || docSnap.id;
            students.push({ id: docSnap.id, name, email });
        } else if (d.lastName || d.displayName) {
            const fullName = `${d.firstName || ""} ${d.lastName || ""}`.trim();
            const friendlyName = d.lastName ? `${d.title ? `${d.title} ` : ""}${d.lastName}`.trim() : (d.displayName || fullName);
            staff.push({
                id: docSnap.id,
                friendlyName,
                fullName: fullName || d.displayName || friendlyName,
                exactDisplayName: d.displayName || fullName || friendlyName,
                lastName: d.lastName || "",
                category: OFFICE_ROLES.has(d.category) ? "Office" : "Staff"
            });
        }
    });

    students.sort((a, b) => a.name.localeCompare(b.name));
    staff.sort((a, b) => (a.lastName || a.friendlyName).localeCompare(b.lastName || b.friendlyName));

    cachedDirectory = { students, staff };
    return cachedDirectory;
}

// =====================================================================
// 🛠️ TEACHER FIX ISSUES TAB & STALE PASS ACTIONS
// =====================================================================

export function initFixIssuesTab() {
    const tabToday = document.getElementById("tab-history-today");
    const tabYesterday = document.getElementById("tab-history-yesterday");
    const tabIssues = document.getElementById("tab-history-issues");
    if (!tabIssues) return;

    tabIssues.addEventListener("click", () => {
        if (tabToday) { tabToday.style.background = "#e0e0e0"; tabToday.style.color = "#333"; }
        if (tabYesterday) { tabYesterday.style.background = "#e0e0e0"; tabYesterday.style.color = "#333"; }
        tabIssues.style.background = "#c62828";
        tabIssues.style.color = "white";

        document.getElementById("list-history-today")?.classList.add("hidden");
        document.getElementById("list-history-yesterday")?.classList.add("hidden");
        document.getElementById("list-history-issues")?.classList.remove("hidden");
    });
}

export function processStuckPasses(stalePasses, currentUser) {
    const tabIssues = document.getElementById("tab-history-issues");
    const issuesCount = document.getElementById("issues-count");
    if (!tabIssues) return;

    const myStalePasses = stalePasses.filter((pass) => {
        const hasOrigin = pass.originTeacher && pass.originTeacher !== "Unknown" && pass.originTeacher.trim() !== "";
        const hasTarget = pass.targetTeacher && pass.targetTeacher !== "Unknown" && pass.targetTeacher !== "No Receiving Teacher" && pass.targetTeacher.trim() !== "";
        return pass.originTeacher === currentUser?.displayName
            || pass.targetTeacher === currentUser?.displayName
            || pass.senderName === currentUser?.displayName
            || currentUser?.role === "admin"
            || (!hasOrigin && !hasTarget);
    });

    const issuesList = document.getElementById("list-history-issues");
    if (myStalePasses.length > 0) {
        tabIssues.classList.remove("hidden");
        tabIssues.style.display = "flex";
        if (issuesCount) issuesCount.innerText = myStalePasses.length;

        renderPassList(myStalePasses, "list-history-issues", "issues-count");
        tabIssues.style.animation = "pulseAlert 2s infinite";
        if (issuesList?.classList.contains("hidden")) tabIssues.click();
    } else {
        tabIssues.classList.add("hidden");
        if (issuesList) issuesList.innerHTML = "";
    }
}

window.resolveStalePass = async (passId, action) => {
    try {
        if (action === "deleted") {
            const ok = await confirmWidgetAction("Delete Pass Record", "Delete this pass record entirely?", "Delete");
            if (!ok) return;
            await deleteDoc(doc(db, "passes", passId));
            showWidgetToast("Unverified pass deleted.");
        } else if (action === "completed") {
            const ok = await confirmWidgetAction("Complete Pass", "Mark this pass as properly completed?", "Complete");
            if (!ok) return;
            await updateDoc(doc(db, "passes", passId), { status: "completed", needsVerification: false });
            showWidgetToast("Pass marked as completed.");
        } else if (action === "acknowledge") {
            await updateDoc(doc(db, "passes", passId), { needsVerification: false });
            showWidgetToast("Alert acknowledged.");
        }
    } catch (error) {
        console.error("Error resolving stale pass:", error);
        showWidgetToast("Failed to update pass.", true);
    }
};

export async function forceCloseStuckPass(passId) {
    const ok = await confirmWidgetAction("Cancel Old Pass", "Cancel this old pass and remove it from the system?", "Cancel Pass");
    if (ok) await updatePassStatus(passId, "cancelled");
}

// =====================================================================
// ✏️ FULL EDIT / FLAG PASS MODAL
// =====================================================================

export async function openFullEditPassModal(passId, passData) {
    let modal = document.getElementById("full-edit-pass-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "full-edit-pass-modal";
        modal.style.cssText = "display: flex; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.7); z-index: 10000; align-items: center; justify-content: center;";
        document.body.appendChild(modal);
    } else {
        modal.style.display = "flex";
    }

    const toDate = (ts) => {
        if (!ts) return null;
        const d = typeof ts.toDate === "function" ? ts.toDate() : typeof ts.seconds === "number" ? new Date(ts.seconds * 1000) : new Date(ts);
        return Number.isNaN(d.getTime()) ? null : d;
    };
    const fmtTime = (ts) => {
        const d = toDate(ts);
        return d ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : "";
    };
    const fmtDate = (ts) => {
        const d = toDate(ts);
        return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "";
    };

    const initialDate = fmtDate(passData.createdAt || passData.acceptedAt);
    const initialDeparted = fmtTime(passData.acceptedAt || passData.createdAt);
    const initialReturned = fmtTime(passData.returnedAt);

    modal.innerHTML = `
        <div style="background: white; border-radius: 12px; width: 95%; max-width: 500px; display: flex; flex-direction: column; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
            <div style="padding: 15px 20px; background: #0277bd; color: white; display: flex; justify-content: space-between; align-items: center; border-radius: 12px 12px 0 0;">
                <h2 style="margin: 0; font-size: 1.2rem;">✏️ Edit Pass Record</h2>
                <span id="close-edit-modal" style="cursor: pointer; font-size: 1.5rem; font-weight: bold;">✖</span>
            </div>
            <div style="padding: 20px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; max-height: 80vh;">
                <div>
                    <label style="font-weight: bold; display: block; margin-bottom: 5px;">Date of Pass:</label>
                    <input type="date" id="edit-date" value="${esc(initialDate)}" style="width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                </div>
                <div>
                    <label style="font-weight: bold; display: block; margin-bottom: 5px;">Student:</label>
                    <select id="edit-student" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;"><option value="">Loading...</option></select>
                </div>
                <div>
                    <label style="font-weight: bold; display: block; margin-bottom: 5px;">Origin (Staff / Location):</label>
                    <select id="edit-origin" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;"><option value="">Loading...</option></select>
                </div>
                <div>
                    <label style="font-weight: bold; display: block; margin-bottom: 5px;">Destination (Staff or Location):</label>
                    <select id="edit-dest" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;"><option value="">Loading...</option></select>
                </div>
                <div style="background: #f9f9f9; padding: 14px; border-radius: 8px; border: 1px solid #eee;">
                    <label style="font-weight: bold; display: block; margin-bottom: 10px;">Adjust Times:</label>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;"><span>🛫 Left Origin:</span><input type="time" id="edit-time-departed" value="${esc(initialDeparted)}" style="padding: 5px; border: 1px solid #ccc; border-radius: 4px;"></div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;"><span>📍 Arrived Dest:</span><input type="time" id="edit-time-arrived" value="${esc(fmtTime(passData.arrivedAt))}" style="padding: 5px; border: 1px solid #ccc; border-radius: 4px;"></div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;"><span>🚶 Left Dest:</span><input type="time" id="edit-time-left-dest" value="${esc(fmtTime(passData.departedAt))}" style="padding: 5px; border: 1px solid #ccc; border-radius: 4px;"></div>
                    <div style="display: flex; justify-content: space-between; align-items: center;"><span>🏠 Returned:</span><input type="time" id="edit-time-returned" value="${esc(initialReturned)}" style="padding: 5px; border: 1px solid #ccc; border-radius: 4px;"></div>
                </div>

                <button id="btn-flag-fraud" type="button" style="padding: 10px; font-size: 1rem; background: white; color: #c62828; border: 1px solid #c62828; border-radius: 6px; cursor: pointer; font-weight: bold;">🚩 Flag as Fraudulent</button>
                <div id="edit-fraud-box" style="display: none; background: #fff5f5; border: 1px solid #ffcdd2; border-radius: 6px; padding: 10px;">
                    <textarea id="edit-fraud-reason" rows="2" placeholder="Reason for flagging for admin review..." style="width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid #ef9a9a; border-radius: 4px; font-family: inherit; margin-bottom: 8px;"></textarea>
                    <div style="display: flex; justify-content: flex-end; gap: 8px;">
                        <button id="btn-cancel-fraud" type="button" style="padding: 6px 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff; cursor: pointer;">Cancel</button>
                        <button id="btn-confirm-fraud" type="button" style="padding: 6px 12px; border: none; border-radius: 4px; background: #c62828; color: #fff; font-weight: bold; cursor: pointer;">Submit Flag</button>
                    </div>
                </div>

                <button id="btn-submit-edit" type="button" style="padding: 12px; font-size: 1.1rem; background: #fbc02d; color: #333; border: none; border-radius: 6px; cursor: pointer; font-weight: bold;">Save Changes</button>
            </div>
        </div>
    `;

    document.getElementById("close-edit-modal").onclick = () => { modal.style.display = "none"; };

    // Populate dropdowns from cached directory + standardized set names
    try {
        const { students, staff } = await getUserDirectory();
        const studentEmailLower = (passData.studentEmail || "").toLowerCase();
        const rawTarget = (passData.targetTeacher && passData.targetTeacher !== "No Receiving Teacher" && passData.targetTeacher !== "Unknown") ? passData.targetTeacher : "";

        let studentMatched = false;
        let studentsHTML = `<option value="" disabled>Select a student...</option>`;
        students.forEach((s) => {
            const match = !studentMatched && (
                passData.studentId === s.id || (studentEmailLower && s.email.toLowerCase() === studentEmailLower)
                || passData.studentDisplayName === s.name || passData.studentName === s.name
            );
            if (match) studentMatched = true;
            studentsHTML += `<option value="${esc(s.id)}" data-name="${esc(s.name)}" data-email="${esc(s.email)}" ${match ? "selected" : ""}>${esc(s.name)}</option>`;
        });
        if (!studentMatched && (passData.studentDisplayName || passData.studentName)) {
            const name = passData.studentDisplayName || passData.studentName;
            studentsHTML = `<option value="${esc(passData.studentId || passData.studentEmail || name)}" data-name="${esc(name)}" data-email="${esc(passData.studentEmail || "")}" selected>${esc(name)} (Legacy)</option>` + studentsHTML;
        }

        let originMatched = false;
        let originHTML = `<option value="" disabled>Select origin...</option><optgroup label="Staff & Office">`;
        staff.forEach((s) => {
            const match = !originMatched && [s.exactDisplayName, s.friendlyName, s.fullName].some((n) => passData.originTeacher === n || passData.origin === n);
            if (match) originMatched = true;
            originHTML += `<option value="${esc(s.friendlyName)}" data-exact="${esc(s.exactDisplayName)}" data-category="${esc(s.category)}" ${match ? "selected" : ""}>${esc(s.friendlyName)}</option>`;
        });
        const guidanceOriginMatch = !originMatched && (passData.origin === "Guidance (Mauss)" || passData.originTeacher === "Guidance (Mauss)");
        if (guidanceOriginMatch) originMatched = true;
        originHTML += `</optgroup><optgroup label="Other Origins"><option value="Guidance (Mauss)" data-exact="Guidance (Mauss)" data-category="Guidance (Mauss)" ${guidanceOriginMatch ? "selected" : ""}>Guidance (Mauss)</option></optgroup>`;
        if (!originMatched && (passData.origin || passData.originRoom)) {
            const legacy = passData.origin || passData.originRoom;
            originHTML = `<option value="${esc(legacy)}" data-exact="${esc(passData.originTeacher || legacy)}" data-category="Legacy" selected>${esc(legacy)}</option>` + originHTML;
        }

        let destMatched = false;
        let destHTML = `<option value="" disabled>Select destination...</option><optgroup label="Staff & Office (4-Stage)">`;
        staff.forEach((s) => {
            const match = !destMatched && ((rawTarget && rawTarget === s.exactDisplayName) || [s.friendlyName, s.fullName, s.exactDisplayName].includes(passData.destination));
            if (match) destMatched = true;
            destHTML += `<option value="${esc(s.friendlyName)}" data-exact="${esc(s.exactDisplayName)}" data-category="${esc(s.category)}" ${match ? "selected" : ""}>${esc(s.friendlyName)}</option>`;
        });
        destHTML += `</optgroup><optgroup label="Check-In Areas (4-Stage)">`;
        COMPLEX_LOCATIONS.forEach((loc) => {
            const match = !destMatched && (passData.destination === loc || passData.destinationRoom === loc);
            if (match) destMatched = true;
            destHTML += `<option value="${esc(loc)}" data-exact="${esc(loc)}" data-category="${esc(loc)}" ${match ? "selected" : ""}>${esc(loc)}</option>`;
        });
        destHTML += `</optgroup><optgroup label="Restrooms, Drinks & Locker (2-Stage)">`;
        Object.entries(SIMPLE_LOCATIONS).forEach(([category, locs]) => {
            locs.forEach((loc) => {
                const match = !destMatched && (passData.destination === loc || passData.destinationRoom === loc);
                if (match) destMatched = true;
                destHTML += `<option value="${esc(loc)}" data-exact="No Receiving Teacher" data-category="${esc(category)}" ${match ? "selected" : ""}>${esc(loc)}</option>`;
            });
        });
        destHTML += `</optgroup>`;
        if (!destMatched && (passData.destination || passData.destinationRoom)) {
            const legacy = passData.destination || passData.destinationRoom;
            const noCheckIn = passData.requiresCheckIn === false || passData.isNoCheckIn === true;
            const legacyCat = passData.destinationCategory || (noCheckIn ? "Restroom" : "Staff");
            destHTML = `<option value="${esc(legacy)}" data-exact="${esc(noCheckIn ? "No Receiving Teacher" : (rawTarget || legacy))}" data-category="${esc(legacyCat)}" selected>${esc(legacy)}</option>` + destHTML;
        }

        document.getElementById("edit-student").innerHTML = studentsHTML;
        document.getElementById("edit-origin").innerHTML = originHTML;
        document.getElementById("edit-dest").innerHTML = destHTML;
    } catch (err) {
        console.error("Failed to load edit dropdowns:", err);
        showWidgetToast("Error loading staff/student lists.", true);
    }

    // Inline fraud flag box
    const fraudBox = document.getElementById("edit-fraud-box");
    const fraudInput = document.getElementById("edit-fraud-reason");
    document.getElementById("btn-flag-fraud").onclick = () => {
        fraudBox.style.display = fraudBox.style.display === "none" ? "block" : "none";
        if (fraudBox.style.display === "block") fraudInput.focus();
    };
    document.getElementById("btn-cancel-fraud").onclick = () => { fraudBox.style.display = "none"; };
    document.getElementById("btn-confirm-fraud").onclick = async () => {
        const reason = fraudInput.value.trim();
        if (!reason) { fraudInput.style.borderColor = "#c62828"; fraudInput.focus(); return; }
        try {
            await updateDoc(doc(db, "passes", passId), {
                status: "fraudulent_review",
                fraudExplanation: reason,
                flaggedBy: window.currentUser?.displayName || "Teacher",
                flaggedAt: Timestamp.now()
            });
            modal.style.display = "none";
            showWidgetToast("Pass flagged for admin review.");
        } catch (err) {
            console.error("Error flagging pass:", err);
            showWidgetToast("Failed to flag pass.", true);
        }
    };

    // Save changes using standardized set-name fields & 2-stage/4-stage flags
    document.getElementById("btn-submit-edit").onclick = async () => {
        const dateVal = document.getElementById("edit-date").value;
        if (!dateVal) { showWidgetToast("Please select a valid date.", true); return; }

        const btn = document.getElementById("btn-submit-edit");
        btn.innerText = "⏳ Saving...";
        btn.disabled = true;

        try {
            const makeTS = (timeStr) => {
                if (!timeStr) return null;
                const [y, m, d] = dateVal.split("-").map(Number);
                const [hh, mm] = timeStr.split(":").map(Number);
                return Timestamp.fromDate(new Date(y, m - 1, d, hh, mm));
            };

            const sOpt = document.getElementById("edit-student").selectedOptions[0];
            const oOpt = document.getElementById("edit-origin").selectedOptions[0];
            const dOpt = document.getElementById("edit-dest").selectedOptions[0];

            const originFriendly = oOpt?.value || "";
            const destFriendly = dOpt?.value || "";
            const destCategory = dOpt?.getAttribute("data-category") || destFriendly;
            const requiresCheckIn = isComplexPass(destCategory, destFriendly);
            const targetTeacher = requiresCheckIn ? (dOpt?.getAttribute("data-exact") || destFriendly) : "No Receiving Teacher";

            const departedTime = document.getElementById("edit-time-departed").value;
            const returnedTime = document.getElementById("edit-time-returned").value;
            const studentName = sOpt?.getAttribute("data-name") || passData.studentDisplayName || passData.studentName || "";
            const studentEmail = sOpt?.getAttribute("data-email") || passData.studentEmail || "";

            const updateData = {
                acceptedAt: makeTS(departedTime),
                arrivedAt: makeTS(document.getElementById("edit-time-arrived").value),
                departedAt: makeTS(document.getElementById("edit-time-left-dest").value),
                returnedAt: makeTS(returnedTime),
                origin: originFriendly,
                originRoom: originFriendly,
                originTeacher: oOpt?.getAttribute("data-exact") || originFriendly,
                originTeacherLastName: "",
                destination: destFriendly,
                destinationRoom: destFriendly,
                destinationCategory: destCategory,
                destinationTeacher: targetTeacher,
                targetTeacher,
                destTeacherLastName: "",
                requiresCheckIn,
                isNoCheckIn: !requiresCheckIn,
                studentDisplayName: studentName,
                studentName,
                studentEmail,
                studentId: sOpt?.value || passData.studentId || studentEmail,
                editedBy: window.currentUser?.displayName || "A Teacher",
                lastEditedAt: Timestamp.now()
            };

            if (dateVal !== initialDate) updateData.createdAt = makeTS(departedTime || "08:00");
            if (!passData.originalDestination && passData.destination && passData.destination !== destFriendly) updateData.originalDestination = passData.destination;
            if (!passData.originalAcceptedAt && passData.acceptedAt && departedTime !== initialDeparted) updateData.originalAcceptedAt = passData.acceptedAt;
            if (!passData.originalReturnedAt && passData.returnedAt && returnedTime !== initialReturned) updateData.originalReturnedAt = passData.returnedAt;

            await updateDoc(doc(db, "passes", passId), updateData);
            modal.style.display = "none";
            showWidgetToast("✅ Pass history updated.");
        } catch (err) {
            console.error("🔥 Error saving edit pass:", err);
            showWidgetToast("Error saving edit. Check console.", true);
            btn.innerText = "Save Changes";
            btn.disabled = false;
        }
    };
}