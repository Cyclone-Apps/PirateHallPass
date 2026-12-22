// =====================================================================
// 🛡️ ADMIN DASHBOARD MAIN ENTRY POINT
// FILE: public/js/main-admin.js
// =====================================================================

// ==========================================
// 📦 CORE IMPORTS
// ==========================================
import { db } from "./firebase-config.js";
import {
    doc,
    setDoc,
    collection,
    getDocs,
    getDoc,
    onSnapshot,
    query,
    where,
    updateDoc,
    deleteDoc,
    writeBatch,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { handleGoogleLogin, initAuthListener } from "./modules/auth-roles.js";
import { initializeTimeEngine } from "./modules/time-engine.js";
import { renderHeader, renderPassList } from "./modules/ui-widgets.js";
import { confirmWidgetAction, showWidgetToast } from "./modules/ui-widgets/widget-dialogs.js";
import { MapController } from "./modules/map-engine.js";
import { renderLocationLimitsUI } from "../hubs/settings-hub.js";

// ==========================================
// 🧩 ADMIN MODULE IMPORTS
// ==========================================
import { initStudentManagement } from "./admin/admin-students.js";
import { initSettingsManagement } from "./admin/admin-settings.js";
import { initPassesManagement } from "./admin/admin-passes.js";
import { initDashboardManagement } from "./admin/admin-dashboard.js";
import { initMessageCenter } from "./admin/admin-message.js";

// Split Teacher Management Modules
import { initStaffRoster } from "./features/f-staff-roster.js";
import { initStaffSync } from "./features/f-staff-sync.js";
import { initStaffSchedule } from "./features/f-staff-schedule.js";

import { injectEmergencyControlsModal } from "./features/f-lockdowns-admin.js";
import { startBackgroundSweeper } from "./features/pass-sweeper.js";

// ==========================================
// 🎯 GLOBAL BUTTON ACTIONS FOR ADMIN FIX ISSUES
// ==========================================
window.resolveStalePass = async (passId, action) => {
    try {
        if (action === "deleted") {
            const ok = await confirmWidgetAction(
                "Delete Unverified Pass",
                "Are you sure you want to delete this unverified pass?",
                "Delete"
            );
            if (!ok) return;
        }

        await updateDoc(doc(db, "passes", passId), {
            status: action === "deleted" ? "deleted" : "completed",
            needsVerification: false
        });
        showWidgetToast(action === "deleted" ? "Unverified pass deleted." : "Unverified pass marked completed.");
    } catch (error) {
        console.error("Error resolving stale pass:", error);
        showWidgetToast("Failed to update unverified pass.", true);
    }
};

window.clearFlaggedAlert = async (passId) => {
    try {
        const ok = await confirmWidgetAction(
            "Clear Flagged Alert",
            "Mark this flagged/fraudulent alert as resolved and clear it from the dashboard?",
            "Clear Alert"
        );
        if (!ok) return;

        const passRef = doc(db, "passes", passId);
        const snap = await getDoc(passRef);
        const updates = {
            isBypassed: false,
            needsVerification: false,
            alertResolved: true
        };
        if (snap.exists() && snap.data().status !== "active_bypassed") {
            updates.status = "archived";
            updates.archivedAt = serverTimestamp();
        }
        await updateDoc(passRef, updates);
        showWidgetToast("Flagged alert cleared.");
    } catch (error) {
        console.error("Error clearing flagged alert:", error);
        showWidgetToast("Failed to clear flagged alert.", true);
    }
};

// Track live Fix Issues pass IDs in memory so Clear All needs zero extra reads
let currentStalePassIds = [];
let syncClearAllButtonsRef = null;

/**
 * Commits Firestore updates in chunks of 400 to stay safely under
 * Firestore's 500-write limit per writeBatch.
 */
async function commitChunkedPassUpdates(passIds, updatePayload, onProgress = null) {
    const CHUNK_SIZE = 400;
    let processed = 0;

    for (let i = 0; i < passIds.length; i += CHUNK_SIZE) {
        const chunk = passIds.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);

        chunk.forEach((passId) => {
            batch.update(doc(db, "passes", passId), updatePayload);
        });

        await batch.commit();
        processed += chunk.length;
        if (typeof onProgress === "function") {
            onProgress(processed, passIds.length);
        }
    }
}

/**
 * Collects unique clearable Flagged pass IDs currently rendered in the Flagged tab.
 * Only selects cards with `data-action="archived"` so active hallway passes are never touched.
 */
function getRenderedFlaggedPassIds() {
    const listFlagged = document.getElementById("list-admin-flagged");
    if (!listFlagged) return [];

    const ids = new Set();
    listFlagged.querySelectorAll('.card-btn[data-action="archived"][data-id]').forEach((btn) => {
        const id = btn.getAttribute("data-id");
        if (id) ids.add(id);
    });
    return Array.from(ids);
}

/**
 * Initializes the tabs and per-tab Clear All buttons for the Issues Review column
 * on the Admin Dashboard.
 */
function initAdminIssuesTabs() {
    const tabFlagged = document.getElementById("tab-admin-flagged");
    const tabIssues = document.getElementById("tab-admin-issues");
    const listFlagged = document.getElementById("list-admin-flagged");
    const listIssues = document.getElementById("list-admin-issues");

    if (!tabFlagged || !tabIssues || !listFlagged || !listIssues) return;

    // Inject the Clear All toolbar right above the tab lists (once)
    let clearBar = document.getElementById("admin-issues-clear-bar");
    if (!clearBar) {
        clearBar = document.createElement("div");
        clearBar.id = "admin-issues-clear-bar";
        clearBar.style.cssText = "display: flex; justify-content: flex-end; margin: 10px 0 8px 0;";
        clearBar.innerHTML = `
            <button
                id="btn-clear-all-flagged"
                type="button"
                style="width: 100%; padding: 8px 12px; background: #1976d2; color: white; border: none; border-radius: 6px; font-size: 0.88rem; font-weight: 700; cursor: pointer; transition: opacity 0.2s;"
            >
                🧹 Clear All Flagged (0)
            </button>
            <button
                id="btn-clear-all-issues"
                type="button"
                class="hidden"
                style="width: 100%; padding: 8px 12px; background: #c62828; color: white; border: none; border-radius: 6px; font-size: 0.88rem; font-weight: 700; cursor: pointer; transition: opacity 0.2s;"
            >
                🧹 Clear All Fix Issues (0)
            </button>
        `;
        listFlagged.parentNode.insertBefore(clearBar, listFlagged);
    }

    const btnClearFlagged = document.getElementById("btn-clear-all-flagged");
    const btnClearIssues = document.getElementById("btn-clear-all-issues");

    let isClearingFlagged = false;
    let isClearingIssues = false;

    // Keeps both Clear All button labels and disabled states synced with live counts
    const syncClearAllButtons = () => {
        if (btnClearFlagged && !isClearingFlagged) {
            const flaggedCount = getRenderedFlaggedPassIds().length;
            btnClearFlagged.innerText = `🧹 Clear All Flagged (${flaggedCount})`;
            btnClearFlagged.disabled = flaggedCount === 0;
            btnClearFlagged.style.opacity = flaggedCount === 0 ? "0.45" : "1";
            btnClearFlagged.style.cursor = flaggedCount === 0 ? "not-allowed" : "pointer";
        }
        if (btnClearIssues && !isClearingIssues) {
            const issuesCount = currentStalePassIds.length;
            btnClearIssues.innerText = `🧹 Clear All Fix Issues (${issuesCount})`;
            btnClearIssues.disabled = issuesCount === 0;
            btnClearIssues.style.opacity = issuesCount === 0 ? "0.45" : "1";
            btnClearIssues.style.cursor = issuesCount === 0 ? "not-allowed" : "pointer";
        }
    };

    syncClearAllButtonsRef = syncClearAllButtons;

    // Watch #list-admin-flagged for real-time renders from admin-dashboard.js
    const flaggedObserver = new MutationObserver(() => syncClearAllButtons());
    flaggedObserver.observe(listFlagged, { childList: true, subtree: true });

    tabFlagged.addEventListener("click", () => {
        tabFlagged.style.background = "#1976d2";
        tabFlagged.style.color = "white";
        tabIssues.style.background = "#e0e0e0";
        tabIssues.style.color = "#333";

        listFlagged.classList.remove("hidden");
        listIssues.classList.add("hidden");
        btnClearFlagged?.classList.remove("hidden");
        btnClearIssues?.classList.add("hidden");
        syncClearAllButtons();
    });

    tabIssues.addEventListener("click", () => {
        tabIssues.style.background = "#c62828";
        tabIssues.style.color = "white";
        tabFlagged.style.background = "#e0e0e0";
        tabFlagged.style.color = "#333";

        listIssues.classList.remove("hidden");
        listFlagged.classList.add("hidden");
        btnClearIssues?.classList.remove("hidden");
        btnClearFlagged?.classList.add("hidden");
        syncClearAllButtons();
    });

    // Clear All Flagged Handler
    btnClearFlagged?.addEventListener("click", async () => {
        if (isClearingFlagged) return;

        try {
            let passIds = getRenderedFlaggedPassIds();

            // Fallback query if DOM list is empty but unresolved docs exist
            if (passIds.length === 0) {
                const snap = await getDocs(
                    query(collection(db, "passes"), where("status", "in", ["returned_bypassed", "fraudulent_review"]))
                );
                passIds = snap.docs.map((d) => d.id);
            }

            if (passIds.length === 0) {
                showWidgetToast("No flagged alerts to clear.");
                return;
            }

            const ok = await confirmWidgetAction(
                "Clear All Flagged Alerts",
                `Archive and clear all ${passIds.length} flagged alerts from the dashboard? (Pass history records will remain intact.)`,
                `Clear All (${passIds.length})`
            );
            if (!ok) return;

            isClearingFlagged = true;
            btnClearFlagged.disabled = true;
            btnClearFlagged.style.opacity = "0.7";
            btnClearFlagged.innerText = `⏳ Clearing... (0 / ${passIds.length})`;

            await commitChunkedPassUpdates(
                passIds,
                {
                    status: "archived",
                    isBypassed: false,
                    needsVerification: false,
                    alertResolved: true,
                    archivedAt: serverTimestamp()
                },
                (done, total) => {
                    btnClearFlagged.innerText = `⏳ Clearing... (${done} / ${total})`;
                }
            );

            showWidgetToast(`Cleared ${passIds.length} flagged alerts.`);
        } catch (error) {
            console.error("Error clearing all flagged alerts:", error);
            showWidgetToast("Failed to clear all flagged alerts. Check console.", true);
        } finally {
            isClearingFlagged = false;
            syncClearAllButtons();
        }
    });

    // Clear All Fix Issues Handler
    btnClearIssues?.addEventListener("click", async () => {
        if (isClearingIssues) return;

        try {
            let passIds = [...currentStalePassIds];

            if (passIds.length === 0) {
                const snap = await getDocs(
                    query(collection(db, "passes"), where("needsVerification", "==", true))
                );
                passIds = snap.docs.map((d) => d.id);
            }

            if (passIds.length === 0) {
                showWidgetToast("No unverified issues to clear.");
                return;
            }

            const ok = await confirmWidgetAction(
                "Clear All Fix Issues",
                `Mark all ${passIds.length} unverified passes as completed and clear them from Fix Issues?`,
                `Clear All (${passIds.length})`
            );
            if (!ok) return;

            isClearingIssues = true;
            btnClearIssues.disabled = true;
            btnClearIssues.style.opacity = "0.7";
            btnClearIssues.innerText = `⏳ Clearing... (0 / ${passIds.length})`;

            await commitChunkedPassUpdates(
                passIds,
                {
                    status: "completed",
                    needsVerification: false
                },
                (done, total) => {
                    btnClearIssues.innerText = `⏳ Clearing... (${done} / ${total})`;
                }
            );

            showWidgetToast(`Cleared ${passIds.length} unverified passes.`);
        } catch (error) {
            console.error("Error clearing all fix issues:", error);
            showWidgetToast("Failed to clear all fix issues. Check console.", true);
        } finally {
            isClearingIssues = false;
            syncClearAllButtons();
        }
    });

    syncClearAllButtons();
}

// ==========================================
// 🚀 APP INITIALIZATION
// ==========================================

// Start the background clock for the entire app
initializeTimeEngine();

// Build and inject the emergency controls modal into the DOM
injectEmergencyControlsModal();

// Bind Google Login
const btnLogin = document.getElementById("btn-google-login");
if (btnLogin) {
    btnLogin.addEventListener("click", handleGoogleLogin);
}

// Initialize Auth & Load Modules
initAuthListener("admin", async (user, role) => {
    // 1. Set Global User State & Render Nav
    window.currentUser = user;
    window.userRole = role;
    renderHeader(user, role);

    // Start background sweeper (handles expired active & waitlist passes)
    startBackgroundSweeper(user?.email);

    // 2. Boot up all Admin Sub-Systems
    initStudentManagement();
    initSettingsManagement();
    initPassesManagement();
    initDashboardManagement();
    initStaffRoster();
    initStaffSync();
    initStaffSchedule();
    initAdminIssuesTabs();

    // School-wide Fix Issues listener (all unverified auto-cancelled passes)
    const qStale = query(collection(db, "passes"), where("needsVerification", "==", true));
    onSnapshot(qStale, (snapshot) => {
        const stalePasses = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        currentStalePassIds = stalePasses.map((p) => p.id);
        renderPassList(stalePasses, "list-admin-issues", "admin-issues-count");
        if (typeof syncClearAllButtonsRef === "function") {
            syncClearAllButtonsRef();
        }

        const tabIssues = document.getElementById("tab-admin-issues");
        if (tabIssues) {
            tabIssues.style.animation = stalePasses.length > 0 ? "pulseAlert 2s infinite" : "none";
        }
    });
});

// ==========================================
// 🗺️ HELPER: CUSTOM CAPACITY PROMPT (MAP MODE)
// ==========================================
function showCustomCapacityPrompt(roomName, currentLimit) {
    return new Promise((resolve) => {
        const modal = document.createElement("div");
        modal.style.cssText = "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 10001;";

        const limitText = currentLimit !== undefined && currentLimit !== "None" ? currentLimit : "None";

        modal.innerHTML = `
            <div style="background: white; padding: 20px; border-radius: 8px; width: 350px; text-align: center; box-shadow: 0 4px 15px rgba(0,0,0,0.2);">
                <h3 style="margin-top: 0; color: #1a1a1a;">Set Capacity for ${roomName}</h3>
                <p style="margin-bottom: 15px; color: #555;">Currently: <strong>${limitText}</strong></p>
                <input type="number" id="capacity-input" placeholder="Enter max capacity (e.g., 2)" style="width: 90%; padding: 8px; border: 1px solid #ccc; border-radius: 4px; margin-bottom: 20px; font-size: 16px;">
                <div style="display: flex; justify-content: space-between; gap: 5px;">
                    <button id="btn-cap-cancel" style="padding: 8px 12px; background: #ccc; color: #1a1a1a; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Cancel</button>
                    <button id="btn-cap-clear" style="padding: 8px 12px; background: #c62828; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">🗑️ Clear Limit</button>
                    <button id="btn-cap-save" style="padding: 8px 12px; background: #2e7d32; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Save</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const input = document.getElementById("capacity-input");
        input.focus();

        const cleanup = () => modal.remove();

        document.getElementById("btn-cap-cancel").addEventListener("click", () => {
            cleanup();
            resolve(null);
        });

        document.getElementById("btn-cap-clear").addEventListener("click", () => {
            cleanup();
            resolve("CLEAR");
        });

        document.getElementById("btn-cap-save").addEventListener("click", () => {
            cleanup();
            resolve(input.value);
        });
    });
}

// ==========================================
// 🗺️ GLOBAL MODAL & MAP LISTENERS
// ==========================================
document.addEventListener("click", (e) => {
    // --- Close Map Popout Modal ("Done" Button) ---
    const closeMapBtn = e.target.closest("#btn-close-map-popout");
    if (closeMapBtn) {
        e.preventDefault();
        const mapModal = document.getElementById("map-popout-modal");
        if (mapModal) {
            mapModal.classList.add("hidden");
            const mapContainer = document.getElementById("full-map-container");
            if (mapContainer) mapContainer.innerHTML = "";
        }
    }

    // ==========================================
    // 🚦 RESTRICTION SETTINGS MODAL (ZERO-READ)
    // ==========================================
    const capacityBtn = e.target.closest("#btn-location-limits");
    if (capacityBtn) {
        e.preventDefault();
        const settingsModal = document.getElementById("location-settings-modal");
        if (!settingsModal) return;

        // Open immediately and render live settings directly from public/settings.js (0 Firestore reads)
        settingsModal.classList.remove("hidden");
        renderLocationLimitsUI("location-limits-container");
    }

    if (e.target.closest("#btn-close-location-settings")) {
        e.preventDefault();
        document.getElementById("location-settings-modal")?.classList.add("hidden");
    }

    // --- Open the Map to set Room Limits (legacy map capacity button if triggered) ---
    if (e.target.closest("#btn-open-capacity-map")) {
        e.preventDefault();
        document.getElementById("location-settings-modal")?.classList.add("hidden");

        const mapModal = document.getElementById("map-popout-modal");
        if (!mapModal) return;
        mapModal.classList.remove("hidden");
        mapModal.style.zIndex = "10000";

        const modalTitle = mapModal.querySelector("h2");
        if (modalTitle) modalTitle.innerText = "🚦 Click Room to Set Capacity Limit";

        const fetchAndRenderMap = async () => {
            const limitsSnap = await getDocs(collection(db, "location_limits"));
            const currentLimits = {};
            limitsSnap.forEach((docSnap) => {
                currentLimits[docSnap.id] = docSnap.data().maxCapacity;
            });

            const mapContainer = document.getElementById("full-map-container");
            mapContainer.innerHTML = "";

            window.currentCapacityMap = new MapController({
                containerId: "full-map-container",
                mode: "admin_capacity",
                capacityLimits: currentLimits,
                onRoomSelect: async (selection) => {
                    const existingLimit = currentLimits[selection.room] !== undefined ? currentLimits[selection.room] : "None";
                    const result = await showCustomCapacityPrompt(selection.room, existingLimit);
                    if (result === null) return;

                    try {
                        const limitRef = doc(db, "location_limits", selection.room);

                        if (result === "CLEAR") {
                            await deleteDoc(limitRef);
                            delete currentLimits[selection.room];
                        } else {
                            const maxCapacity = parseInt(result, 10);
                            if (!Number.isNaN(maxCapacity)) {
                                await setDoc(limitRef, { maxCapacity: maxCapacity });
                                currentLimits[selection.room] = maxCapacity;
                            } else {
                                showWidgetToast("Please enter a valid number.", true);
                                return;
                            }
                        }

                        window.currentCapacityMap.capacityLimits = currentLimits;
                        window.currentCapacityMap.applyHighlights();
                    } catch (error) {
                        console.error("Error setting limit:", error);
                        showWidgetToast("Failed to save location limit.", true);
                    }
                }
            });
        };
        fetchAndRenderMap();
    }

    // --- Admin Restrictions Map Popout (Student Management) ---
    const triggerBtn = e.target.closest("#btn-open-map-popout");
    if (triggerBtn) {
        e.preventDefault();
        const mapModal = document.getElementById("map-popout-modal");
        if (!mapModal) return;

        mapModal.classList.remove("hidden");
        mapModal.style.zIndex = "10000";

        const modalTitle = mapModal.querySelector("h2");
        if (modalTitle) modalTitle.innerText = "🗺️ Select Restricted Rooms";

        new MapController({
            containerId: "full-map-container",
            mode: "admin_restrictions",
            onRoomSelect: (selection) => {
                const roomsInput = document.getElementById("input-restricted-rooms");
                if (roomsInput) {
                    const currentRooms = roomsInput.value
                        ? roomsInput.value.split(",").map((r) => r.trim()).filter((r) => r)
                        : [];

                    if (!currentRooms.includes(selection.room)) {
                        currentRooms.push(selection.room);
                        roomsInput.value = currentRooms.join(", ");
                        roomsInput.dispatchEvent(new Event("input", { bubbles: true }));
                        roomsInput.dispatchEvent(new Event("change", { bubbles: true }));
                    }
                }
                mapModal.classList.add("hidden");
            }
        });
    }

    // --- Area Lockdown Map Popout (Multi-Select & Visual Toggle) ---
    const areaLockdownBtn = e.target.closest("#btn-modify-area-lockdown");
    if (areaLockdownBtn) {
        e.preventDefault();
        const mapModal = document.getElementById("map-popout-modal");
        if (!mapModal) return;

        const emergencyModal = document.getElementById("emergency-modal");
        if (emergencyModal) emergencyModal.classList.add("hidden");

        mapModal.classList.remove("hidden");
        mapModal.style.zIndex = "10000";

        const modalTitle = mapModal.querySelector("h2");
        if (modalTitle) {
            modalTitle.innerHTML = "🗺️ Select Corridors to Toggle Lockdown";
        }

        const paintLockedCorridors = async () => {
            const settingsRef = doc(db, "settings", "emergencyState");
            const snap = await getDoc(settingsRef);
            const currentLocked = snap.exists() ? snap.data().lockedCorridors || [] : [];

            const mapSvg = document.getElementById("interactive-school-map");
            if (!mapSvg) return;

            mapSvg.querySelectorAll(".map-node").forEach((node) => {
                const id = node.getAttribute("data-id");
                const box = node.querySelector(".corridor-box, .zone-box");
                if (box) {
                    box.style.fill = currentLocked.includes(id) ? "url(#hazard-stripes)" : "";
                }
            });
        };

        new MapController({
            containerId: "full-map-container",
            mode: "admin_restrictions",
            onRoomSelect: () => {}
        });

        const mapContainer = document.getElementById("full-map-container");

        if (window.lockdownClickListener) {
            mapContainer.removeEventListener("click", window.lockdownClickListener);
        }

        window.lockdownClickListener = async (evt) => {
            if (mapModal.classList.contains("hidden") || modalTitle.innerHTML !== "🗺️ Select Corridors to Toggle Lockdown") {
                mapContainer.removeEventListener("click", window.lockdownClickListener);
                return;
            }

            const mapNode = evt.target.closest(".map-node");
            if (!mapNode) return;

            const selectedCorridor = mapNode.getAttribute("data-id");
            if (!selectedCorridor) return;

            const settingsRef = doc(db, "settings", "emergencyState");
            const snap = await getDoc(settingsRef);
            let currentLocked = snap.exists() ? snap.data().lockedCorridors || [] : [];

            if (currentLocked.includes(selectedCorridor)) {
                currentLocked = currentLocked.filter((c) => c !== selectedCorridor);
            } else {
                currentLocked.push(selectedCorridor);
            }

            await setDoc(settingsRef, { lockedCorridors: currentLocked }, { merge: true });
            paintLockedCorridors();
        };

        mapContainer.addEventListener("click", window.lockdownClickListener);
        setTimeout(paintLockedCorridors, 150);
    }
});

// ==========================================
// 📨 MESSAGE CENTER SETUP
// ==========================================
async function setupMessageCenterData() {
    try {
        const cached = sessionStorage.getItem("cachedAdminAllUsers");
        if (cached) {
            initMessageCenter(JSON.parse(cached));
            return;
        }

        const querySnapshot = await getDocs(collection(db, "users"));
        const allUsers = [];

        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            allUsers.push({
                id: docSnap.id,
                name: data.displayName || data.studentName || "Unknown User",
                role: data.role || "student"
            });
        });

        sessionStorage.setItem("cachedAdminAllUsers", JSON.stringify(allUsers));
        initMessageCenter(allUsers);
    } catch (error) {
        console.error("Error loading users for Message Center:", error);
    }
}

setupMessageCenterData();