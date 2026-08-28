// public/js/main-student/click-handlers.js

import { db } from "../firebase-config.js";
import { doc, updateDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { renderMapModal, renderStaffModal } from "../modules/student-ui.js";
import { updatePassStatus } from "../modules/pass-engine.js";
import { finalizePassCreation } from '../features/f-finalize-pass.js';
import { getSpoofSafeTimestamp } from "../modules/time-engine.js";
import { getTeachersForRoom, isNoCheckInRoom, buildStaffDropdownHTML } from "../features/f-room-names.js";
import { getCorridorForRoom, markDataReady } from "../main-student.js"; 

export function initClickHandlers() {
    document.addEventListener("click", async (e) => {

        // ==========================================
        // MAP ZOOM ENGINE (Native Panning & Scrolling)
        // ==========================================
        const zoomGlass = e.target.closest(".map-zoom-glass");
        if (zoomGlass) {
            e.preventDefault();
            e.stopPropagation(); 
            
            const mapSvg = document.getElementById("interactive-school-map");
            if (!mapSvg) return;

            const mapContainer = mapSvg.parentElement; 
            const iconText = zoomGlass.querySelector(".zoom-icon-text");

            if (!mapContainer) return;

            mapContainer.style.overflow = "auto";
            mapSvg.style.transition = "width 0.3s ease";

            if (mapSvg.style.width === "150vw") {
                mapSvg.style.width = "100%";
                mapSvg.style.height = "100%";
                mapContainer.style.display = "flex";
                mapContainer.style.justifyContent = "center";
                mapContainer.style.alignItems = "center";
                iconText.textContent = "🔍+"; 
                if (typeof window.hideTeacherNamesOnMap === "function") window.hideTeacherNamesOnMap();
            } else {
                mapContainer.style.display = "block";
                mapSvg.style.maxWidth = "none";
                mapSvg.style.maxHeight = "none";
                mapSvg.removeAttribute("preserveAspectRatio");
                mapSvg.style.width = "150vw";
                mapSvg.style.height = "auto";
                iconText.textContent = "🔍-"; 
                if (typeof window.showTeacherNamesOnMap === "function") window.showTeacherNamesOnMap();
                
                setTimeout(() => {
                    mapContainer.scrollLeft = (mapContainer.scrollWidth - mapContainer.clientWidth) / 2;
                    mapContainer.scrollTop = (mapContainer.scrollHeight - mapContainer.clientHeight) / 2;
                }, 320);
            }
            return; 
        }

        // --- MAP CONTROLS ---
        if (e.target.id === "btn-open-map") {
            let mapModal = document.getElementById("map-modal");
            if (!mapModal) {
                console.warn("⚠️ Map modal missing! Triggering renderMapModal()...");
                if (typeof renderMapModal === "function") renderMapModal();
                mapModal = document.getElementById("map-modal");
            }
            if (mapModal) mapModal.classList.remove("hidden");
        }
        
        if (e.target.id === "close-map-modal") {
            const mapModal = document.getElementById("map-modal");
            if (mapModal) mapModal.classList.add("hidden");
        }
        
        // ==========================================
        // ROOM SELECTION ON MAP (With Teacher Lookup)
        // ==========================================
        const mapNode = e.target.closest(".map-node");
        if (mapNode) {
            e.preventDefault();
            
            const selectedDestination = mapNode.getAttribute("data-id") || mapNode.id || "";
            const matchKey = selectedDestination.toLowerCase().replace(/^room\s+/i, '').trim();
            
            if (!selectedDestination) return;

            document.querySelectorAll(".map-node").forEach(node => node.classList.remove("selected"));
            mapNode.classList.add("selected");

            let activePeriod = "1"; 
            if (window.currentTimeState && window.currentTimeState.currentPeriod) {
                activePeriod = String(window.currentTimeState.currentPeriod);
            }
            
            let teacherDisplay = "";
            let rawName = null;
            const staffList = window.activeStaffList || [];

            for (const staff of staffList) {
                let activeRoom = null;
                if (staff.roomAssignments && staff.roomAssignments[activePeriod] && staff.roomAssignments[activePeriod].room !== "No Room") {
                    activeRoom = staff.roomAssignments[activePeriod].room;
                } else {
                    activeRoom = staff.mapName || staff.room || staff.roomNumber || null;
                }

                if (activeRoom) {
                    const cleanActiveRoom = activeRoom.toLowerCase().replace(/^room\s+/i, '').trim();
                    if (cleanActiveRoom === matchKey) {
                        rawName = staff.lastName || staff.displayName;
                        break;
                    }
                }
            }

            if (rawName) {
                mapNode.dataset.officialTeacher = rawName;
                let cleanName = rawName.trim();
                if (cleanName.includes(",")) {
                    cleanName = cleanName.split(",")[0].trim();
                } else {
                    const parts = cleanName.split(/\s+/);
                    if (parts.length > 1) {
                        const titles = ["mr.", "mrs.", "ms.", "miss", "dr.", "coach"];
                        const firstWord = parts[0].toLowerCase();
                        if (titles.includes(firstWord)) {
                            cleanName = parts[0] + " " + parts[parts.length - 1];
                        } else {
                            cleanName = parts[parts.length - 1];
                        }
                    }
                }
                teacherDisplay = ` (${cleanName})`;
            }

            const labelElement = document.getElementById("selected-room-label");
            if (labelElement) labelElement.innerText = `Destination: Room ${selectedDestination.toUpperCase()}${teacherDisplay}`;

            const confirmBtn = document.getElementById("btn-confirm-destination");
            if (confirmBtn) confirmBtn.disabled = false;

            window.selectedDestination = selectedDestination;
            if (teacherDisplay) window.selectedDestinationTeacher = teacherDisplay.replace(/[()]/g, '').trim();
        }

        // --- STAFF SELECT CONTROLS ---
        if (e.target.id === "btn-open-staff") {
            let staffModal = document.getElementById("staff-modal");
            if (!staffModal) {
                if (typeof renderStaffModal === "function") renderStaffModal();
                staffModal = document.getElementById("staff-modal");
            }

            const searchInput = document.getElementById("staff-search-input");
            const customList = document.getElementById("staff-custom-list");
            const btnConfirmStaff = document.getElementById("btn-confirm-staff-destination");
            
            if (searchInput && customList && window.activeStaffList) {
                const sortedStaff = [...window.activeStaffList].sort((a, b) => a.displayName.localeCompare(b.displayName));
                
                const renderOptions = (filterText = "") => {
                    const query = filterText.toLowerCase();
                    customList.innerHTML = ""; 
                    let hasMatches = false;
                    customList.dataset.selectedValue = "";
                    customList.dataset.selectedTeacher = "";

                    sortedStaff.forEach(staff => {
                        const roomText = staff.room ? ` (${staff.room})` : "";
                        let formattedName = staff.displayName;
                        if (staff.title && staff.lastName) {
                            formattedName = `${staff.title} ${staff.lastName}`;
                        }
                        const displayValue = `${formattedName}${roomText}`;
                        const destinationValue = staff.room ? staff.room : staff.displayName; 
                        
                        if (displayValue.toLowerCase().includes(query) || staff.displayName.toLowerCase().includes(query)) {
                            hasMatches = true;
                            const row = document.createElement("div");
                            row.style.cssText = "padding: 10px; margin-bottom: 2px; cursor: pointer; border-radius: 4px; transition: background 0.2s;";
                            row.textContent = displayValue;
                            
                            row.onclick = () => {
                                Array.from(customList.children).forEach(child => {
                                    child.style.background = "transparent";
                                    child.style.fontWeight = "normal";
                                    child.style.color = "black";
                                });
                                row.style.background = "#1976d2";
                                row.style.fontWeight = "bold";
                                row.style.color = "white";
                                customList.dataset.selectedValue = destinationValue;
                                customList.dataset.selectedTeacher = staff.displayName;
                                btnConfirmStaff.disabled = false;
                            };
                            customList.appendChild(row);
                        }
                    });

                    if (!hasMatches) {
                        const noMatchDiv = document.createElement("div");
                        noMatchDiv.style.cssText = "padding: 10px; color: #888; text-align: center; font-style: italic;";
                        noMatchDiv.textContent = `No staff found matching "${filterText}"...`;
                        customList.appendChild(noMatchDiv);
                    }
                };

                renderOptions("");
                searchInput.value = "";
                btnConfirmStaff.disabled = true;

                searchInput.oninput = (e) => {
                    renderOptions(e.target.value);
                    btnConfirmStaff.disabled = true; 
                };
            }
            if (staffModal) staffModal.style.display = "flex";
        }
        
        if (e.target.id === "close-staff-modal" || e.target.id === "staff-modal") {
            const staffModal = document.getElementById("staff-modal");
            if (staffModal) staffModal.style.display = "none";
        }

        // --- CONFIRM STAFF DESTINATION ---
        if (e.target.id === "btn-confirm-staff-destination") {
            const customList = document.getElementById("staff-custom-list");
            if (customList && customList.dataset.selectedValue) {
                const destinationValue = customList.dataset.selectedValue;
                const teacherName = customList.dataset.selectedTeacher;
                const staffModal = document.getElementById("staff-modal");
                if (staffModal) staffModal.style.display = "none";

                const passType = window.currentUser?.role === "teacher" || window.currentUser?.role === "admin" ? "proxy" : "standard";

                try {
                    if (typeof finalizePassCreation === "function") finalizePassCreation(destinationValue, teacherName, passType);
                } catch (err) {
                    console.error("❌ Error running finalizePassCreation:", err);
                }
            }
        }

        // ==========================================
        // GLOBAL WAITLIST CONTROLS
        // ==========================================
        if (e.target.id === "btn-accept-waitlist") {
            const passId = e.target.getAttribute("data-id");
            if (!passId) return;
            e.target.innerText = "Claiming...";
            e.target.disabled = true;
            if (typeof updatePassStatus === "function") updatePassStatus(passId, "active");
        }

        if (e.target.id === "btn-cancel-waitlist") {
            const passId = e.target.getAttribute("data-id");
            if (!passId) return;
            if (confirm("Are you sure you want to cancel your pass request?")) {
                e.target.innerText = "Canceling...";
                e.target.disabled = true;
                if (typeof updatePassStatus === "function") updatePassStatus(passId, "rejected");
            }
        }

        // =======================================================
        // PHASE 1 -> 2: Teacher Check-In (Arrival)
        // =======================================================
        const checkInBtn = e.target.closest("#btn-teacher-checkin");
        if (checkInBtn) {
            const passId = checkInBtn.getAttribute("data-id");
            if (!passId) return;
            try {
                checkInBtn.disabled = true;
                checkInBtn.innerText = "⏳ Checking in...";
                const passRef = doc(db, "passes", passId);
                await updateDoc(passRef, { arrivedAt: getSpoofSafeTimestamp() });
            } catch (error) {
                console.error("Error checking in:", error);
                alert("Failed to check in. Please try again.");
                checkInBtn.disabled = false;
                checkInBtn.innerText = "🏢 Check In Student (Dest. Teacher)";
            }
        }

        // =======================================================
        // PHASE 2 -> 3: Teacher Depart (Return to Origin)
        // =======================================================
        const departBtn = e.target.closest("#btn-teacher-depart");
        if (departBtn) {
            const passId = departBtn.getAttribute("data-id");
            if (!passId) return;
            try {
                departBtn.disabled = true;
                departBtn.innerText = "⏳ Updating...";
                const passRef = doc(db, "passes", passId);
                await updateDoc(passRef, { departedAt: getSpoofSafeTimestamp() });
            } catch (error) {
                console.error("Error departing:", error);
                alert("Failed to update departure. Please try again.");
                departBtn.disabled = false;
                departBtn.innerText = "🚶 Depart Student (Return to Origin)";
            }
        }

        // ==========================================
        // 1. STUDENT CONFIRMS MAP DESTINATION
        // ==========================================
        if (e.target.id === "btn-confirm-destination") {
            const dest = window.selectedDestination;
            if (!dest) return; 

            window.showLoading();
            const passType = window.currentUser?.role === "teacher" || window.currentUser?.role === "admin" ? "proxy" : "standard";

            if (!window.sysInfo) window.sysInfo = {};
            let skipRoomsMap = window.sysInfo.skipCheckInRooms;
            window.globalDisabledRoomsMap = window.sysInfo.disabledRooms || {};

            if (!skipRoomsMap || Object.keys(skipRoomsMap).length === 0) {
    try {
        const settingsSnap = await getDoc(doc(db, "system", "settings"));
        
        // Ensure window.sysInfo exists before we try to attach data to it
        if (!window.sysInfo) window.sysInfo = {};

        if (settingsSnap.exists()) {
            skipRoomsMap = settingsSnap.data().skipCheckInRooms || {};
            window.sysInfo.skipCheckInRooms = skipRoomsMap;
            
            const disabledRooms = settingsSnap.data().disabledRooms || {};
            window.sysInfo.disabledRooms = disabledRooms;
            window.globalDisabledRoomsMap = disabledRooms;
            
            if (typeof markDataReady === "function") markDataReady("settings");
        } else {
            skipRoomsMap = {};
            window.globalDisabledRoomsMap = {};
        }
    } catch (error) {
        console.warn("⚠️ Couldn't fetch settings natively.", error);
        skipRoomsMap = {};
        window.globalDisabledRoomsMap = {};
    }
}

let isNoCheckIn = false;

// Declared ONCE here
const destLower = dest.toLowerCase();

if (destLower.includes("hallway") || destLower.includes("hall") || destLower.includes("corridor") || destLower.includes("block")) {
    if (typeof window.hideLoading === "function") window.hideLoading(); 
    alert(`🚫 You may not select ${dest} as a destination.`);
    return; 
}

// REMOVED: Duplicate `const destLower = dest.toLowerCase();` was here

const nodeCorridor = getCorridorForRoom(dest)?.toLowerCase();

// --- NEW DEBUG LOGS ---
console.log("🔍 --- RESTRICTION CHECK ---");
console.log("Destination:", destLower);
console.log("Corridor:", nodeCorridor);
console.log("Currently Disabled Rooms/Halls Map:", window.sysInfo?.disabledRooms);
console.log("----------------------------");

if (window.sysInfo?.disabledRooms && (window.sysInfo.disabledRooms[destLower] || (nodeCorridor && window.sysInfo.disabledRooms[nodeCorridor]))) {
    const userRole = window.currentUser?.role || "student";
    if (userRole !== "admin" && userRole !== "teacher" && userRole !== "staff") {
        if (typeof window.hideLoading === "function") window.hideLoading(); 
        alert(`🚫 ${dest} is currently unavailable due to hallway/room restrictions.`);
        return; 
    }
}

if (skipRoomsMap[destLower] === true) {
    isNoCheckIn = true;
} else if (typeof isNoCheckInRoom === "function") {
    isNoCheckIn = isNoCheckInRoom(dest, window.sysInfo);
}

            window.hideLoading();

            let targetTeacher = "Unknown";
            const teachers = getTeachersForRoom(dest);
            
            if (teachers.length === 1) targetTeacher = teachers[0].displayName;

            if (targetTeacher === "Unknown" && !isNoCheckIn) {
                const staffOptions = buildStaffDropdownHTML(dest);
                const overlay = document.createElement("div");
                overlay.style.cssText = "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.8); z-index: 9999; display: flex; justify-content: center; align-items: center;";
                
                overlay.innerHTML = `
                    <div style="background: white; padding: 30px; border-radius: 12px; max-width: 400px; width: 90%; text-align: center; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
                        <h2 style="margin-top: 0; color: #1565c0;">Who are you seeing?</h2>
                        <p style="color: #555; margin-bottom: 20px;">Please select the staff member you are visiting in <strong>${dest}</strong>.</p>
                        <select id="popup-staff-select" style="width: 100%; padding: 12px; font-size: 1.1rem; border: 2px solid #ccc; border-radius: 8px; margin-bottom: 20px;">
                            ${staffOptions}
                        </select>
                        <div style="display: flex; gap: 10px;">
                            <button id="popup-btn-cancel" style="flex: 1; padding: 12px; font-size: 1.1rem; background: #eee; border: none; border-radius: 8px; cursor: pointer; color: #333; font-weight: bold;">Cancel</button>
                            <button id="popup-btn-confirm" style="flex: 1; padding: 12px; font-size: 1.1rem; background: #2e7d32; border: none; border-radius: 8px; cursor: pointer; color: white; font-weight: bold;">Continue</button>
                        </div>
                    </div>
                `;
                document.body.appendChild(overlay);

                document.getElementById("popup-btn-cancel").addEventListener("click", () => {
                    document.body.removeChild(overlay);
                    document.getElementById("btn-confirm-destination").innerText = "Confirm Destination";
                    document.getElementById("btn-confirm-destination").disabled = false;
                });

                document.getElementById("popup-btn-confirm").addEventListener("click", async (e) => {
                    const confirmBtn = e.target;
                    confirmBtn.disabled = true;
                    confirmBtn.innerText = "Processing...";
                    confirmBtn.style.opacity = "0.5";

                    targetTeacher = document.getElementById("popup-staff-select").value;
                    document.body.removeChild(overlay);

                    window.showLoading();
                    await finalizePassCreation(dest, targetTeacher, passType, isNoCheckIn);
                    window.hideLoading();
                });
                return; 
            } 
            
            if (isNoCheckIn) targetTeacher = "No Receiving Teacher";
            window.showLoading();
            await finalizePassCreation(dest, targetTeacher, passType, isNoCheckIn);
            window.hideLoading();
        }

        // ==========================================
        // 2. TEACHER APPROVAL HANDOFF CONTROLS
        // ==========================================
        if (e.target && e.target.id === "btn-teacher-approve") {
            const passId = e.target.getAttribute("data-id");
            if (passId) {
                e.target.innerText = "⏳ Approving...";
                e.target.disabled = true;
                e.target.style.opacity = "0.5";

                const rejectBtn = document.getElementById("btn-teacher-reject");
                if (rejectBtn) {
                    rejectBtn.disabled = true;
                    rejectBtn.style.opacity = "0.5";
                }

                updatePassStatus(passId, "active").catch(err => {
                    console.error(err);
                    e.target.innerText = "✅ Approve";
                    e.target.disabled = false;
                    e.target.style.opacity = "1";
                    if (rejectBtn) {
                        rejectBtn.disabled = false;
                        rejectBtn.style.opacity = "1";
                    }
                });
            }
        }
        
        if (e.target && e.target.id === "btn-teacher-reject") {
            const passId = e.target.getAttribute("data-id");
            if (passId) {
                e.target.innerText = "⏳ Rejecting...";
                e.target.disabled = true;
                e.target.style.opacity = "0.5";

                const approveBtn = document.getElementById("btn-teacher-approve");
                if (approveBtn) {
                    approveBtn.disabled = true;
                    approveBtn.style.opacity = "0.5";
                }

                updatePassStatus(passId, "rejected").catch(err => {
                    console.error(err);
                    e.target.innerText = "❌ Reject";
                    e.target.disabled = false;
                    e.target.style.opacity = "1";
                    if (approveBtn) {
                        approveBtn.disabled = false;
                        approveBtn.style.opacity = "1";
                    }
                });
            }
        }

        // ==========================================
        // 3. TEACHER RETURN HANDOFF CONTROL
        // ==========================================
        if (e.target && e.target.id === "btn-teacher-return") {
            const passId = e.target.getAttribute("data-id");
            if (passId) {
                e.target.innerText = "⏳ Ending Pass...";
                e.target.disabled = true;
                e.target.style.opacity = "0.5";

                updatePassStatus(passId, "returned").catch(err => {
                    console.error(err);
                    e.target.innerText = "🛑 End Pass (Student Returned)";
                    e.target.disabled = false;
                    e.target.style.opacity = "1";
                });
            }
        }
    });
}