// public/js/main-student/ui-helpers.js
import { db } from "../firebase-config.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let loadingTimeout = null;

// ==========================================
// --- GLOBAL LOADING SPINNER FUNCTIONS ---
// ==========================================
window.showLoading = (delay = 400) => {
    if (loadingTimeout) clearTimeout(loadingTimeout);
    loadingTimeout = setTimeout(() => {
        const overlay = document.getElementById("loading-overlay");
        if (overlay) overlay.classList.remove("hidden");
        loadingTimeout = null;
    }, delay); 
};

window.hideLoading = () => {
    if (loadingTimeout) {
        clearTimeout(loadingTimeout);
        loadingTimeout = null;
    }
    const overlay = document.getElementById("loading-overlay");
    if (overlay) overlay.classList.add("hidden");
};

/**
 * 🟢 Appends a checkmark to the bottom-left of the main card when a background sync finishes
 */
export function markDataReady(syncKey) {
    const container = document.getElementById("sync-status-indicator");
    if (!container) return;
    if (container.querySelector(`[data-sync="${syncKey}"]`)) return;

    const span = document.createElement("span");
    span.dataset.sync = syncKey;
    span.innerText = "✔️";
    span.title = `Ready: ${syncKey}`;
    span.style.cssText = "line-height: 1; display: inline-block;";
    container.appendChild(span);
}

// 📍 Helper: Get Corridor from Map Node
export function getCorridorForRoom(roomName) {
    if (!roomName) return "Unknown";
    const node = document.querySelector(`.map-node[data-id="${roomName}"]`);
    if (node) {
        return node.getAttribute("data-corridor") || "Unknown";
    }
    return "Unknown";
}

// =======================================================
// 🧠 HELPER: EMERGENCY STRING FALLBACKS
// =======================================================
export function fallbackFormatName(rawName) {
    if (!rawName || rawName === "Unknown" || rawName === "No Receiving Teacher") return rawName;
    let cleanName = rawName.trim();
    if (cleanName.includes(",")) return cleanName.split(",")[0].trim();
    
    const parts = cleanName.split(/\s+/);
    if (parts.length > 1) {
        const titles = ["mr.", "mrs.", "ms.", "miss", "dr.", "coach"];
        const firstWord = parts[0].toLowerCase();
        if (titles.includes(firstWord)) return firstWord.charAt(0).toUpperCase() + firstWord.slice(1) + " " + parts[parts.length - 1];
        return parts[parts.length - 1];
    }
    return cleanName;
}

export function fallbackLastName(rawName) {
    if (!rawName || rawName === "Unknown" || rawName === "No Receiving Teacher") return rawName;
    let cleanName = rawName.trim();
    if (cleanName.includes(",")) return cleanName.split(",")[0].trim();
    const parts = cleanName.split(/\s+/);
    return parts[parts.length - 1]; 
}

// =======================================================
// 🧠 HELPER: DATABASE TEACHER LOOKUP
// =======================================================
export async function getTeacherProfileFromDB(searchName) {
    if (!searchName || searchName === "Unknown" || searchName === "No Receiving Teacher") return null;
    
    try {
        const usersRef = collection(db, "users");
        let snapshot;
        let q = query(usersRef, where("displayName", "==", searchName));
        snapshot = await getDocs(q);
        
        if (snapshot.empty) {
            q = query(usersRef, where("lastName", "==", searchName));
            snapshot = await getDocs(q);
        }
        
        if (snapshot.empty && searchName.includes(" ")) {
            const isolatedLastName = searchName.trim().split(" ").pop();
            if (isolatedLastName) {
                q = query(usersRef, where("lastName", "==", isolatedLastName));
                snapshot = await getDocs(q);
            }
        }

        if (!snapshot.empty) {
            const docSnap = snapshot.docs[0];
            return { id: docSnap.id, ...docSnap.data() }; 
        }
    } catch (error) {
        console.warn("⚠️ DB Teacher Lookup failed, using fallbacks.", error);
    }
    return null;
}

// ==========================================
// 🟢 MAP OVERLAY: Swap Room Numbers for Teacher Names
// ==========================================
export function setupMapOverlays() {
    window.showTeacherNamesOnMap = function() {
        const mapSvg = document.getElementById("interactive-school-map");
        if (!mapSvg) return;
        
        let p = "1"; 
        if (window.currentTimeState && window.currentTimeState.currentPeriod) {
            p = String(window.currentTimeState.currentPeriod).trim();
        }
        const baseP = p.replace(/\D/g, '') || "1";
        
        const staffList = window.activeStaffList || [];
        if (staffList.length === 0) return;

        mapSvg.querySelectorAll(".map-node").forEach(node => {
            const dataId = node.getAttribute("data-id") || "";
            const matchKey = dataId.toLowerCase().replace(/^room\s+/i, '').trim();
            if (!matchKey) return;

            let rawName = null;

            for (const staff of staffList) {
                let activeRoom = null;
                if (staff.roomAssignments) {
                    if (staff.roomAssignments[p] && staff.roomAssignments[p].room !== "No Room") {
                        activeRoom = staff.roomAssignments[p].room;
                    } else if (staff.roomAssignments[baseP] && staff.roomAssignments[baseP].room !== "No Room") {
                        activeRoom = staff.roomAssignments[baseP].room;
                    }
                } else {
                    activeRoom = staff.room || staff.roomNumber || null;
                }

                if (activeRoom) {
                    const cleanActiveRoom = activeRoom.toLowerCase().replace(/^room\s+/i, '').trim();
                    if (cleanActiveRoom === matchKey) {
                        rawName = staff.mapName && staff.mapName.trim() !== "" ? staff.mapName : (staff.lastName || staff.displayName);
                        break; 
                    }
                }
            }

            if (rawName) {
                let cleanName = rawName.trim();
                if (cleanName.includes(",")) {
                    cleanName = cleanName.split(",")[0].trim();
                } else {
                    const parts = cleanName.split(/\s+/);
                    if (parts.length > 1) {
                        const titles = ["mr.", "mrs.", "ms.", "miss", "dr.", "coach"];
                        const firstWord = parts[0].toLowerCase();
                        if (titles.includes(firstWord)) cleanName = parts[0] + " " + parts[parts.length - 1];
                        else cleanName = parts[parts.length - 1];
                    }
                }

                const textEl = node.querySelector("text.lbl-room, text.lbl-large");
                if (textEl) {
                    if (!textEl.hasAttribute("data-orig-text")) {
                        textEl.setAttribute("data-orig-text", textEl.textContent);
                        textEl.setAttribute("data-orig-font", textEl.getAttribute("font-size") || "");
                        textEl.setAttribute("data-orig-fill", textEl.getAttribute("fill") || "");
                    }
                    textEl.textContent = cleanName;
                    textEl.setAttribute("fill", "#0277bd");
                    textEl.setAttribute("font-size", cleanName.length > 12 ? "10" : "13");
                }
            }
        });
    };
}