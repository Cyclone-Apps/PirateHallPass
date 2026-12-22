// public/js/main-student/message-center.js
import { db } from "../firebase-config.js";
import { collection, query, where, onSnapshot, doc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAdjustedNow } from "../modules/time-engine.js";

// Keep HTML state local to this module so the renderer can combine them
let currentProxyPassesHTML = "";
let currentAdminAnnouncementText = "";

// Track active listeners so Sleep Mode can cleanly unsubscribe them
let unsubAnnouncements = null;
let unsubProxyPasses = null;

/**
 * 🛑 Shuts down Message Center listeners (called by Sleep Mode)
 */
export function stopMessageCenterListeners() {
    if (typeof unsubAnnouncements === "function") {
        unsubAnnouncements();
        unsubAnnouncements = null;
    }
    if (typeof unsubProxyPasses === "function") {
        unsubProxyPasses();
        unsubProxyPasses = null;
    }
}

/**
 * 🎨 Renders Admin Announcements and Proxy Passes into the Message Center container.
 */
export function renderMessageCenter() {
    // 🛑 EMERGENCY OVERRIDE: Stop drawing normal messages if a lockdown is active
    if (window.currentLoudLockdown || (window.currentQuietLockdown && window.emergencyState?.quietShowToStudents)) {
        console.log("🛑 renderMessageCenter: Emergency active. Yielding to lockdown UI.");
        return; 
    }

    const container = document.getElementById("admin-messages-container");
    if (!container) return;

    let finalHTML = "";

    if (currentProxyPassesHTML) {
        finalHTML += currentProxyPassesHTML;
    }

    if (currentAdminAnnouncementText) {
        finalHTML += `<div style="padding: 5px; margin-top: 5px;">${currentAdminAnnouncementText}</div>`;
    }

    if (!currentProxyPassesHTML && !currentAdminAnnouncementText) {
        finalHTML += `<p style="color: #888; font-style: italic; margin: 5px 0; text-align: center;">No active announcements.</p>`;
    }

    container.innerHTML = finalHTML;
}

/**
 * 📢 Initializes the real-time listener for school-wide or targeted announcements.
 */
export function initAnnouncementsListener(currentUser) {
    if (typeof unsubAnnouncements === "function") unsubAnnouncements();

    const qAnnouncements = query(collection(db, "announcements"), where("active", "==", true));
    
    unsubAnnouncements = onSnapshot(qAnnouncements, (snapshot) => {
        let validMessages = [];
        const userEmail = currentUser?.email;
        
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const docId = docSnap.id;
            
            // Skip if user already cleared it
            if (data.readBy && data.readBy.includes(userEmail)) return; 
            
            let isTarget = false;
            if (data.audience === 'everyone' || data.audience === 'students') { 
                isTarget = true;
            } else if (data.audience === 'specific' && userEmail && (data.targets.includes(userEmail) || data.targets.includes(currentUser.uid))) {
                isTarget = true; 
            }
            
            if (isTarget) {
                let msgHtml = `<strong style="color: #c62828; font-weight: 900;">Admin: ${data.message}</strong>`;
                if (data.link) {
                    msgHtml += ` <a href="${data.link}" target="_blank" style="text-decoration: none; margin-left: 5px;" title="Open Link">🔗</a>`;
                }
                msgHtml += ` <button onclick="window.dismissAnnouncement('${docId}')" style="margin-left: 10px; padding: 2px 6px; font-size: 0.8rem; cursor: pointer; border: 1px solid #ccc; border-radius: 4px; background: white;">Clear</button>`;
                validMessages.push(msgHtml);
            }
        });
        
        currentAdminAnnouncementText = validMessages.length > 0 ? validMessages.join('<br><hr style="border: 0; border-top: 1px solid #eee; margin: 8px 0;"><br>') : "";
        renderMessageCenter();
    });
}

/**
 * 🎫 Initializes the real-time listener for proxy passes sent to the student's inbox.
 * OPTIMIZED: Filters directly in Firestore by uiLocation == "message_center"
 */
export function initProxyPassListener(studentEmail) {
    if (!studentEmail) return;
    if (typeof unsubProxyPasses === "function") unsubProxyPasses();

    const qProxyPasses = query(
        collection(db, "passes"), 
        where("studentEmail", "==", studentEmail.toLowerCase()),
        where("uiLocation", "==", "message_center")
    );
    
    unsubProxyPasses = onSnapshot(qProxyPasses, (snapshot) => {
        let passMessages = [];
        
        snapshot.forEach((docSnap) => {
            const passData = docSnap.data();
            const passId = docSnap.id;
            
            let dateStr = "upcoming date";
            if (passData.scheduledDate) {
                const d = new Date(passData.scheduledDate + "T12:00:00");
                if (!isNaN(d)) dateStr = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            }

            const isTardy = passData.type === "tardy";
            const isRequired = passData.passType && passData.passType.toLowerCase() === "required";
            const teacherName = passData.senderName || passData.teacherName || "Teacher";
            
            let headerTitle = "";
            let middleText = "";
            let actionButtonsHtml = "";
            
            if (isTardy) {
                headerTitle = `⏳ Tardy Pass from ${teacherName}:`;
                middleText = `<span style="font-size: 0.95rem; color: #333; display: inline-block; margin-top: 4px;">You received a Tardy Pass to <strong>${passData.destination}</strong>.</span>`;
                actionButtonsHtml = `<button onclick="window.viewScheduledPass('${passId}')" style="background: #4593F1; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer; width: 100%; font-weight: bold; font-size: 0.9rem; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: opacity 0.2s;">👁️ View</button>`;
            } else {
                const passLabel = isRequired ? "Required Pass" : "Scheduled Pass";
                headerTitle = `🎫 ${passLabel} from ${teacherName} on ${dateStr}.`;

                const today = getAdjustedNow();
                const yyyy = today.getFullYear();
                const mm = String(today.getMonth() + 1).padStart(2, '0');
                const dd = String(today.getDate()).padStart(2, '0');
                const todayStr = `${yyyy}-${mm}-${dd}`;

                if (passData.scheduledDate === todayStr) {
                    actionButtonsHtml = `
                        <div style="display: flex; gap: 8px; width: 100%;">
                            <button onclick="window.viewScheduledPass('${passId}')" style="flex: 1; background: #4593F1; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 0.9rem; display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: opacity 0.2s;">👁️ View</button>
                            <button onclick="window.useScheduledPass('${passId}')" style="flex: 1; background: #28a745; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 0.9rem; display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: opacity 0.2s;">🚀 Use</button>
                        </div>`;
                } else {
                    actionButtonsHtml = `<button onclick="window.viewScheduledPass('${passId}')" style="background: #4593F1; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer; width: 100%; font-weight: bold; font-size: 0.9rem; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: opacity 0.2s;">👁️ View</button>`;
                }
            }
            
            let msgHtml = `
                <div style="background: #ebf4ff; border: 1px solid #4593F1; padding: 12px; border-radius: 8px; margin-bottom: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                    <strong style="color: #0d47a1; font-weight: 800; font-size: 1rem; display: block; margin-bottom: ${middleText ? '4px' : '10px'};">${headerTitle}</strong>
                    ${middleText}
                    <div style="margin-top: 10px;">
                        ${actionButtonsHtml}
                    </div>
                </div>`;
            passMessages.push(msgHtml);
        });

        currentProxyPassesHTML = passMessages.join("");
        renderMessageCenter();
    }, (error) => {
        console.error("Error listening to proxy passes:", error);
    });
}

/**
 * 🧹 Global function attached to window so the inline HTML button can trigger the dismiss action.
 */
window.dismissAnnouncement = async (docId) => {
    if (!window.currentUser?.email) return;
    try {
        await updateDoc(doc(db, "announcements", docId), {
            readBy: arrayUnion(window.currentUser.email)
        });
    } catch (error) {
        console.error("Error dismissing message:", error);
    }
};

window.renderMessageCenter = renderMessageCenter;
