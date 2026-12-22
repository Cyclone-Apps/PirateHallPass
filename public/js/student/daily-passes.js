// =====================================================================
// 🎫 DAILY PASS HISTORY & LOCAL CACHING
// FILE: public/js/student/daily-passes.js
// =====================================================================
import { db } from "../firebase-config.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ---------------------------------------------------------
// 1. INITIAL LOAD (Runs exactly ONCE on session start)
// ---------------------------------------------------------
export async function loadDailyPassHistory(user) {
    if (!user || !user.email) return; 

    showLoaderModal("Assembling today's pass history...");

    try {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const passesRef = collection(db, "passes");

        // 1. Fetch passes the legacy/standard way (studentId == email)
        const qLegacy = query(
            passesRef,
            where("studentId", "==", user.email),
            where("createdAt", ">=", startOfToday)
        );

        // 2. Fetch passes the spoofed/new way (studentEmail == email)
        const qNew = query(
            passesRef,
            where("studentEmail", "==", user.email),
            where("createdAt", ">=", startOfToday)
        );

        // Run both queries simultaneously
        const [snapLegacy, snapNew] = await Promise.all([
            getDocs(qLegacy), 
            getDocs(qNew)
        ]);

        const passesMap = new Map();

        // Add all results to a Map (this automatically removes any duplicates if a pass matches both)
        snapLegacy.forEach(doc => passesMap.set(doc.id, { id: doc.id, ...doc.data() }));
        snapNew.forEach(doc => passesMap.set(doc.id, { id: doc.id, ...doc.data() }));

        const passes = Array.from(passesMap.values());

        // Sort them chronologically
        passes.sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis());

        localStorage.setItem(`daily_passes_${user.uid}`, JSON.stringify(passes));

        renderPassHistoryUI(passes);
        
    } catch (error) {
        console.error("Error loading daily passes:", error);
    } finally {
        hideLoaderModal();
    }
}

// ---------------------------------------------------------
// 2. LOCAL UPDATE (Runs when a student completes a pass)
// ---------------------------------------------------------
export function appendPassToHistory(passData, user) {
    if (!user || !user.uid) return;

    let cached = JSON.parse(localStorage.getItem(`daily_passes_${user.uid}`) || "[]");

    // 1. Give the pass a local end time immediately so the UI displays it before the database round-trip finishes
    if (passData.status === "returned" && !passData.returnedAt && !passData.endedAt) {
        passData.returnedAt = new Date().toISOString(); 
    }

    // 2. Check if this pass already exists in the cache (prevents duplicates)
    const existingIndex = cached.findIndex(p => p.id === passData.id);

    if (existingIndex >= 0) {
        // Update the existing pass with the new data (like the end time)
        cached[existingIndex] = { ...cached[existingIndex], ...passData };
    } else {
        // Only append to the bottom if it is genuinely a new pass
        cached.push(passData); 
    }

    localStorage.setItem(`daily_passes_${user.uid}`, JSON.stringify(cached));

    // Re-render UI locally (NO DATABASE CALL!)
    renderPassHistoryUI(cached);
}

// ---------------------------------------------------------
// 3. UI RENDERER
// ---------------------------------------------------------
function renderPassHistoryUI(passes) {
    const container = document.getElementById("daily-pass-history-list");
    if (!container) return;

    // Added "completed" so auto-swept passes still show up on the student dashboard
    const completedPasses = passes.filter(p => p.status === "returned" || p.status === "archived" || p.status === "completed");

    if (completedPasses.length === 0) {
        container.innerHTML = `<p style="color: #aaa; font-style: italic; margin: 0; text-align: center;">No completed passes today.</p>`;
        return;
    }

    // Helper inside renderer to cleanly parse any timestamp variant
    const parseTime = (timestamp) => {
        if (!timestamp) return null;
        let dateObj;
        if (timestamp.toDate) {
            dateObj = timestamp.toDate();
        } else if (timestamp.seconds) {
            dateObj = new Date(timestamp.seconds * 1000);
        } else {
            dateObj = new Date(timestamp);
        }
        return isNaN(dateObj.getTime()) ? null : dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    container.innerHTML = completedPasses.map(pass => {
        const startTime = parseTime(pass.createdAt) || '--:--';
        const endTime = parseTime(pass.returnedAt || pass.endedAt || pass.updatedAt);
        const timeDisplay = endTime ? `${startTime} - ${endTime}` : startTime;

        // Check if pass was auto-swept or has a comment
        const isAutoEnded = pass.endedBy === "system" || pass.status === "auto_ended" || pass.comments;
        const commentText = isAutoEnded ? "System Ended Pass Due to Being Timed Out" : pass.comments;

        const commentHtml = commentText 
            ? `<div style="font-size: 0.85rem; color: var(--pirate-red, #ef1a14); margin-top: 6px; font-weight: bold;">📝 ${commentText}</div>` 
            : '';

        return `
            <div style="background: #f8f9fa; border: 1px solid #ddd; border-left: 4px solid #757575; border-radius: 6px; padding: 10px; margin-bottom: 10px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); width: 100%; text-align: left;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                    <span style="font-weight: bold; color: #333;">🎯 ${pass.destination}</span>
                    <span style="color: #666; font-size: 0.85rem; font-weight: bold;">${timeDisplay}</span>
                </div>
                <div style="font-size: 0.85rem; color: #555;">
                    📍 Origin: <strong>${pass.originRoom || pass.origin || 'Unknown'}</strong>
                </div>
                ${commentHtml}
            </div>
        `;
    }).join("");
}

// ---------------------------------------------------------
// 4. LOADING UI (Pirate GIF)
// ---------------------------------------------------------
function showLoaderModal(titleText) {
    let modal = document.getElementById("history-loader-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "history-loader-modal";
        Object.assign(modal.style, {
            position: "fixed", top: "0", left: "0", width: "100%", height: "100%",
            backgroundColor: "rgba(0, 0, 0, 0.8)", display: "flex",
            justifyContent: "center", alignItems: "center", zIndex: "9999"
        });
        modal.innerHTML = `
            <div style="background: transparent; padding: 40px; text-align: center; font-family: sans-serif;">
                <img src="./Pirate-Pass-Think.gif" alt="Thinking..." style="width: 100px; height: 100px; margin-bottom: 20px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 15px rgba(255,255,255,0.5);">
                <h2 id="history-loader-text" style="margin: 0; font-size: 1.5rem; color: #fff; text-shadow: 2px 2px 4px rgba(0,0,0,0.8);">${titleText}</h2>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        const textEl = document.getElementById("history-loader-text");
        if (textEl) textEl.innerText = titleText;
    }
    modal.style.display = "flex";
}

function hideLoaderModal() {
    const modal = document.getElementById("history-loader-modal");
    if (modal) modal.style.display = "none";
}