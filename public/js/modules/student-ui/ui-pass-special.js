// =====================================================================
// 🏫 SPECIAL PASS SCREENS (Waitlists, Warnings, Scheduled)
// FILE: public/js/modules/student-ui/ui-pass-special.js
// =====================================================================
import { doc, deleteDoc, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../../firebase-config.js";
import { getAdjustedNow } from "../time-engine.js";

export function renderStudentWaitlistScreen(pass) {
    const container = document.getElementById("kiosk-main-widget");
    container.innerHTML = `
        <div class="kiosk-card panel" style="text-align: center; border-left: 10px solid #f57c00;">
            <h2>⏳ You are in the Queue</h2>
            <p>The <strong>${pass.destination}</strong> is currently at full capacity.</p>
            <div id="queue-pos-display" style="font-size: 3.5rem; font-weight: bold; margin: 20px 0; color: #f57c00;">#${pass.queuePosition}</div>
            <p>You will be notified automatically when a spot opens up.</p>
            <button id="btn-cancel-waitlist" data-id="${pass.id}" style="padding: 15px 30px; font-size: 1.2rem; background: #c62828; color: white; border: none; border-radius: 8px; cursor: pointer; margin-top: 30px;">
                ❌ Cancel Request
            </button>
        </div>
    `;
}

export function renderStudentAcceptScreen(pass) {
    const container = document.getElementById("kiosk-main-widget");
    container.innerHTML = `
        <div class="kiosk-card panel" style="text-align: center; border-left: 10px solid #2e7d32; background: #e8f5e9;">
            <h2 style="color: #2e7d32;">🎉 Your Spot is Ready!</h2>
            <p>A spot opened up in <strong>${pass.destination}</strong>.</p>
            <p>You have 2 minutes to claim this pass before it is offered to the next student.</p>
            <button id="btn-accept-waitlist" data-id="${pass.id}" style="padding: 20px 40px; font-size: 1.5rem; background: #2e7d32; color: white; border: none; border-radius: 8px; cursor: pointer; margin-top: 20px;">
                ✅ Claim My Spot
            </button>
        </div>
    `;
}

export function calculateDynamicQueuePosition(myPass, allPasses) {
    const othersWaiting = allPasses.filter(p => p.destination === myPass.destination && p.status === "waitlist");
    othersWaiting.sort((a, b) => (a.createdAt?.toDate?.() || new Date(0)) - (b.createdAt?.toDate?.() || new Date(0)));
    return othersWaiting.findIndex(p => p.id === myPass.id) + 1; 
}

export function renderStudentBlindRestrictionScreen(pass) {
    const container = document.getElementById("kiosk-main-widget");
    if (!container) return;
    
    container.style.backgroundColor = "";
    container.innerHTML = `
        <div class="kiosk-card panel" style="text-align: center; border: 4px solid #c62828; background: #ffebee; padding: 40px; border-radius: 12px; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center;">
            <h1 style="color: #c62828; font-size: 3rem; margin-bottom: 10px;">🛑 Request temporarily denied.</h1>
            <p style="font-size: 1.5rem; color: #333; margin-top: 20px; max-width: 80%;">Please wait 5 minutes and try again.</p>
            <button id="btn-cancel-restricted" data-id="${pass.id}" style="margin-top: 40px; font-size: 1.5rem; padding: 20px 40px; background-color: #c62828; color: white; border: none; border-radius: 8px; cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                ❌ Cancel Request
            </button>
        </div>
    `;

    const cancelBtn = document.getElementById("btn-cancel-restricted");
    if (cancelBtn) {
        cancelBtn.addEventListener("click", async () => {
            cancelBtn.innerText = "Canceling...";
            cancelBtn.disabled = true;
            try {
                await deleteDoc(doc(db, "passes", pass.id));
                console.log(`✅ [RESTRICTION] Restricted pass ${pass.id} deleted successfully.`);
            } catch (error) {
                console.error("❌ Error deleting restricted pass:", error);
                alert("Failed to cancel. Please refresh the page.");
                location.reload();
            }
        });
    }
}

export function renderStudentScheduledScreen(pass) {
    const mainContainer = document.getElementById("kiosk-main-widget");
    if (!mainContainer) return;

    let teacherName = pass.proxyTeacherName || pass.teacherName || "Teacher";
    let dateStr = "an upcoming date";
    if (pass.scheduledDate) {
        const d = new Date(pass.scheduledDate + "T12:00:00");
        if (!isNaN(d)) dateStr = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    }

    let timeStr = "when available";
    if (pass.scheduledPeriod && pass.scheduledPeriod !== "None") {
        timeStr = `${pass.scheduledPeriod} period`;
    } else if (pass.scheduledTime) {
        const [hourStr, minStr] = pass.scheduledTime.split(':');
        if (hourStr && minStr) {
            let h = parseInt(hourStr, 10);
            const ampm = h >= 12 ? 'pm' : 'am';
            h = h % 12 || 12;
            timeStr = `${h}:${minStr} ${ampm}`;
        }
    }

    const reqType = (pass.passType && pass.passType.toLowerCase() === 'required') ? 'required' : 'requested';
    
    mainContainer.style.backgroundColor = ""; 
    mainContainer.innerHTML = `
        <div class="kiosk-card panel" style="text-align: center; border: 4px solid #9e9e9e; background: #f5f5f5; padding: 40px; border-radius: 12px; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center;">
            <p style="color: #616161; font-size: 1.4rem; font-weight: 500; margin-bottom: 20px; text-transform: uppercase;">
                Scheduled Pass from ${teacherName}<br><span style="font-size: 1.1rem; opacity: 0.8; text-transform: none;">on ${dateStr} at ${timeStr}</span>
            </p>
            <h1 style="color: #212121; font-size: 4rem; margin: 10px 0; line-height: 1;">${pass.studentDisplayName || "Student"}</h1>
            <h2 style="color: #424242; font-size: 2.5rem; margin-bottom: 10px;">Is <span style="color: var(--pirate-red, #d32f2f);">${reqType}</span> to go to <strong>${pass.destination}</strong></h2>
            ${pass.purpose ? `<h3 style="color: #757575; font-size: 1.5rem; margin-bottom: 20px; font-weight: normal; font-style: italic;">"${pass.purpose}"</h3>` : ''}
            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; width: 80%;">
                <span style="font-size: 1.1rem; color: #616161;">📢 Scheduled By: ${teacherName}</span>
            </div>
        </div>
    `;
}

export async function renderStudentYellowWarningScreen(pass) {
    const mainContainer = document.getElementById("kiosk-main-widget");
    const sidebar = document.getElementById("kiosk-sidebar-widget");

    if (mainContainer) {
        mainContainer.style.backgroundColor = ""; 
        mainContainer.innerHTML = `
            <div class="kiosk-card panel" style="text-align: center; border: 4px solid #fbc02d; background: #fffde7; padding: 40px; border-radius: 12px; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                <p style="color: #856404; font-size: 1.4rem; font-weight: 500; margin-bottom: 20px; text-transform: uppercase;">Teacher Authorization Required<br><span style="font-size: 1.1rem; opacity: 0.8; text-transform: none;">please hand your iPad to your teacher</span></p>
                <h1 style="color: #f57f17; font-size: 3rem; margin-bottom: 10px;">⚠️ Request Flagged</h1>
                <h2 style="color: #f9a825; font-size: 1.8rem; margin-bottom: 20px;">${pass.warningReason || "High pass volume detected."}</h2>
                <div style="display: flex; gap: 15px; justify-content: center; width: 100%; max-width: 500px; margin-top: 20px;">
                    <button id="btn-teacher-approve" data-id="${pass.id}" class="primary-btn" style="flex: 1; font-size: 1.4rem; padding: 12px;">✅ Approve</button>
                    <button id="btn-teacher-reject" data-id="${pass.id}" class="danger-btn" style="flex: 1; font-size: 1.4rem; padding: 12px;">❌ Reject</button>
                </div>
            </div>
        `;
    }

    if (sidebar) {
        sidebar.innerHTML = `<div class="kiosk-card panel" style="height: 100%; display: flex; justify-content: center; align-items: center;"><h2>Loading Log...</h2></div>`;
        const startOfDay = getAdjustedNow();
        startOfDay.setHours(0, 0, 0, 0);
        const q = query(collection(db, "passes"), where("studentId", "==", pass.studentId), where("createdAt", ">=", startOfDay));

        try {
            const snaps = await getDocs(q);
            let logHtml = `<div class="kiosk-card panel" style="height: 100%; overflow-y: auto;"><h2 style="margin-top: 0; color: #333; border-bottom: 2px solid #eee; padding-bottom: 10px;">📅 Today's Pass Log</h2><ul style="list-style: none; padding: 0;">`;
            let count = 0;
            
            const sortedDocs = snaps.docs.map(d => d.data()).sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
            sortedDocs.forEach(p => {
                if (p.status.includes("active") || p.status.includes("returned") || p.status === "archived") {
                    count++;
                    let timeStr = "Unknown Time";
                    if (p.acceptedAt) timeStr = new Date(p.acceptedAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                    else if (p.createdAt) timeStr = new Date(p.createdAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                    
                    logHtml += `<li style="margin-bottom: 15px; padding: 15px; background: #f9f9f9; border-left: 5px solid #fbc02d; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                        <strong style="font-size: 1.1rem; color: #111;">📍 ${p.destination}</strong><br>
                        <span style="font-size: 0.9rem; color: #555;">Approved: <strong>${timeStr}</strong></span><br>
                        <span style="font-size: 0.8rem; color: #888;">Status: ${p.status.replace('_', ' ').toUpperCase()}</span>
                    </li>`;
                }
            });
            if (count === 0) logHtml += `<p style="color: #666; font-style: italic; padding: 10px;">No completed passes today.</p>`;
            logHtml += `</ul></div>`;
            sidebar.innerHTML = logHtml; 
        } catch (err) {
            console.error("Error loading log:", err);
            sidebar.innerHTML = `<div style="padding: 20px; color: red;">Failed to load log.</div>`;
        }
    }
}