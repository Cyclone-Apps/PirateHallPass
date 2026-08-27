// public/js/main-student/message-center.js
import { collection, query, where, onSnapshot, doc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAdjustedNow } from "../modules/time-engine.js";

export function initMessageCenterListeners(db) {
    // 1. Core Renderer Function
    window.renderMessageCenter = () => {
        if (window.currentLoudLockdown || (window.currentQuietLockdown && window.emergencyState?.quietShowToStudents)) {
            return; // Yield to lockdown UI
        }

        const container = document.getElementById("admin-messages-container");
        if (!container) return;

        let finalHTML = "";
        if (window.currentProxyPassesHTML) finalHTML += window.currentProxyPassesHTML;
        if (window.currentAdminAnnouncementText) finalHTML += `<div style="padding: 5px; margin-top: 5px;">${window.currentAdminAnnouncementText}</div>`;

        if (!window.currentProxyPassesHTML && !window.currentAdminAnnouncementText) {
            finalHTML += `<p style="color: #888; font-style: italic; margin: 5px 0; text-align: center;">No active announcements.</p>`;
        }
        container.innerHTML = finalHTML;
    };

    // 2. Global Dismiss Function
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

    // 3. Announcements Listener
    const qAnnouncements = query(collection(db, "announcements"), where("active", "==", true));
    onSnapshot(qAnnouncements, (snapshot) => {
        let validMessages = [];
        const userEmail = window.currentUser?.email;
        
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.readBy && data.readBy.includes(userEmail)) return;
            
            let isTarget = (data.audience === 'everyone' || data.audience === 'students');
            if (data.audience === 'specific' && userEmail && (data.targets.includes(userEmail) || data.targets.includes(window.currentUser?.uid))) {
                isTarget = true; 
            }
            
            if (isTarget) {
                let msgHtml = `<strong style="color: #c62828; font-weight: 900;">Admin: ${data.message}</strong>`;
                if (data.link) msgHtml += ` <a href="${data.link}" target="_blank" style="text-decoration: none; margin-left: 5px;">🔗</a>`;
                msgHtml += ` <button onclick="window.dismissAnnouncement('${docSnap.id}')" style="margin-left: 10px; padding: 2px 6px; font-size: 0.8rem; cursor: pointer; border: 1px solid #ccc; border-radius: 4px; background: white;">Clear</button>`;
                validMessages.push(msgHtml);
            }
        });
        
        window.currentAdminAnnouncementText = validMessages.length > 0 ? validMessages.join('<br><hr style="border: 0; border-top: 1px solid #eee; margin: 8px 0;"><br>') : "";
        if (typeof window.renderMessageCenter === "function") window.renderMessageCenter();
    });

    // 4. Proxy Pass Inbox Listener
    const targetStudentEmail = window.currentStudentProfile?.email || window.currentUser?.email;
    if (targetStudentEmail) {
        const qProxyPasses = query(collection(db, "passes"), where("studentEmail", "==", targetStudentEmail.toLowerCase()));
        onSnapshot(qProxyPasses, (snapshot) => {
            let passMessages = [];
            snapshot.forEach((docSnap) => {
                const passData = docSnap.data();
                if (passData.uiLocation === "message_center") {
                    // Pass rendering logic for message-center.js
                    const createdDate = passData.timestamp ? new Date(passData.timestamp) : new Date();
                    let dateStr = "Unknown Date";
                    let timeStr = "Unknown Time";
                    
                    if (!isNaN(createdDate.getTime())) {
                        dateStr = createdDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
                        timeStr = createdDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    }
                    
                    let bgCol = "#f8f9fa"; let borderCol = "#ddd"; let statusText = "Pending";
                    if (passData.status === "active") { bgCol = "#e8f5e9"; borderCol = "#4caf50"; statusText = "Approved"; }
                    else if (passData.status === "rejected") { bgCol = "#ffebee"; borderCol = "#f44336"; statusText = "Rejected"; }
                    else if (passData.status === "returned") { bgCol = "#e3f2fd"; borderCol = "#2196f3"; statusText = "Completed"; }

                    passMessages.push(`
                        <div style="background: ${bgCol}; border-left: 4px solid ${borderCol}; padding: 10px; margin-bottom: 10px; border-radius: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                                <strong style="font-size: 1.1rem;">Pass from ${passData.teacherName || "Teacher"}</strong>
                                <span style="font-size: 0.85rem; color: #555; background: rgba(0,0,0,0.05); padding: 2px 6px; border-radius: 4px;">${dateStr} @ ${timeStr}</span>
                            </div>
                            <div style="font-size: 0.95rem; margin-bottom: 8px;">
                                <strong>Destination:</strong> Room ${passData.destination || "Unknown"}<br>
                                <strong>Status:</strong> ${statusText}
                            </div>
                        </div>
                    `);
                }
            });
            window.currentProxyPassesHTML = passMessages.join("");
            if (typeof window.renderMessageCenter === "function") window.renderMessageCenter();
        });
    }
}