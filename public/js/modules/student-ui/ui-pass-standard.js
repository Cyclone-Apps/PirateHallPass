// =====================================================================
// 🏫 STANDARD PASS SCREENS (Waiting, Active)
// FILE: public/js/modules/student-ui/ui-pass-standard.js
// =====================================================================

export function renderStudentWaitingScreen(pass, statusData) {
    const container = document.getElementById("kiosk-main-widget");
    if (!container) return;

    let bgColor, textColor, titleColor;
    let buttonsHtml = '';
    let extraInfoHtml = '';

    const isScheduled = pass.scheduledWhen || pass.scheduledDate || pass.senderName;
    const isTeacherSent = pass.isProxy === true || 
                          (pass.senderId && pass.senderId !== pass.studentId) || 
                          (pass.senderName && pass.senderName !== pass.studentDisplayName && pass.senderName !== pass.studentName);

    let timeStr = "";
    if (pass.scheduledPeriod && pass.scheduledPeriod !== "None") {
        timeStr = ` during ${pass.scheduledPeriod} period`;
    } else if (pass.scheduledTime) {
        const [hourStr, minStr] = pass.scheduledTime.split(':');
        if (hourStr && minStr) {
            let h = parseInt(hourStr, 10);
            const ampm = h >= 12 ? 'pm' : 'am';
            h = h % 12 || 12;
            timeStr = ` at ${h}:${minStr} ${ampm}`;
        }
    }

    let timeWarningHtml = '';
    if (isScheduled && timeStr) {
        timeWarningHtml = `
            <style>@keyframes blink-warning { 0% { opacity: 1; } 50% { opacity: 0.3; } 100% { opacity: 1; } }</style>
            <div style="font-size: clamp(1.1rem, 3vh, 1.3rem); color: #d32f2f; font-weight: bold; text-align: center; padding: 10px; margin-top: 10px; animation: blink-warning 2s infinite;">
                ⚠️ Intended for use${timeStr}
            </div>
        `;
    }

    if (statusData.statusLevel === 'red') {
        bgColor = "#f8d7da"; textColor = "#721c24"; titleColor = "#721c24";
        
        let studentMessage = "This pass is currently not allowed for you.";
        if (statusData.restrictionType === 'temporary') {
            studentMessage += "<br><br><span style='font-size: 1.1rem; opacity: 0.9;'>Please try again in 5 minutes.</span>";
        } else if (statusData.restrictionType === 'capacity') {
            studentMessage += `<br><br><span style='font-size: 1.1rem; opacity: 0.9;'>⏳ Waitlist Position: <strong>${statusData.waitlistPosition}</strong></span>`;
        }

        extraInfoHtml = `
            <div style="background: white; color: #721c24; padding: 10px; border-radius: 8px; margin: 10px auto; max-width: 90%; border: 2px solid #f5c6cb;">
                <strong style="font-size: 1.1rem;">🛑 RESTRICTED REQUEST</strong><br>
                <span style="font-size: 1rem;">${studentMessage}</span>
            </div>
        `;

        buttonsHtml = `<button id="btn-teacher-reject" data-id="${pass.id}" class="danger-btn" style="width: 100%; max-width: 300px; font-size: 1.3rem; padding: 15px;">❌ Cancel Request</button>`;

        if (isTeacherSent) {
            buttonsHtml += `
            <div style="margin-top: 10px;">
                <button id="btn-save-for-later" data-id="${pass.id}" style="width: 100%; max-width: 300px; padding: 12px; font-size: 1.1rem; background: #6c757d; color: white; border: none; border-radius: 6px; cursor: pointer;">
                    🔙 Nevermind, Save for Later
                </button>
            </div>`;
        }

    } else {
        bgColor = statusData.statusLevel === 'yellow' ? "#fff3cd" : "#d4edda"; 
        textColor = statusData.statusLevel === 'yellow' ? "#856404" : "#155724"; 
        titleColor = statusData.statusLevel === 'yellow' ? "#856404" : "#155724";
        
        buttonsHtml = `
            <div style="display: flex; gap: 10px; justify-content: center; width: 100%; max-width: 500px; margin: 0 auto;">
                <button id="btn-teacher-approve" data-id="${pass.id}" class="primary-btn" style="flex: 1; font-size: 1.3rem; padding: 15px;">✅ Approve</button>
                <button id="btn-teacher-reject" data-id="${pass.id}" class="danger-btn" style="flex: 1; font-size: 1.3rem; padding: 15px;">❌ Reject</button>
            </div>
        `;

        if (isTeacherSent) {
            buttonsHtml += `
            <div style="width: 100%; max-width: 500px; margin: 10px auto 0 auto;">
                <button id="btn-save-for-later" data-id="${pass.id}" style="width: 100%; padding: 12px; font-size: 1.1rem; background: #6c757d; color: white; border: none; border-radius: 6px; cursor: pointer;">
                    🔙 Nevermind, Save for Later
                </button>
            </div>`;
        }
    }

    let teacherNoteHtml = '';
    if (pass.isProxy || pass.senderName) {
        teacherNoteHtml = `
            <div style="background: rgba(255,255,255,0.6); padding: 10px; border-radius: 8px; margin-bottom: 10px; font-size: 1rem; color: #444; border: 1px solid rgba(0,0,0,0.1); text-align: left; max-width: 90%; margin-left: auto; margin-right: auto;">
                <strong style="color: #1565c0;">📢 Scheduled By:</strong> ${pass.senderName || "A Teacher"}<br>
                <strong style="color: #1565c0;">Purpose:</strong> ${pass.purpose || "Not specified"}
            </div>
        `;
    }

    let displayTeacherName = pass.targetTeacher;
    if (displayTeacherName && displayTeacherName !== "Unknown" && window.activeStaffList) {
        const teacherProfile = window.activeStaffList.find(staff => staff.displayName === pass.targetTeacher);
        if (teacherProfile && teacherProfile.title && teacherProfile.lastName) {
            displayTeacherName = `${teacherProfile.title} ${teacherProfile.lastName}`;
        }
    }

    container.style.backgroundColor = bgColor;
    container.innerHTML = `
        <div style="width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; padding: 10px; overflow: hidden;">
            <div style="flex-shrink: 0; text-align: center;">
                <p style="color: ${titleColor}; font-size: clamp(1.1rem, 3vh, 1.4rem); font-weight: 500; margin-bottom: 5px; text-transform: uppercase;">
                    Teacher Authorization Required<br><span style="font-size: 0.85em; opacity: 0.8; text-transform: none;">please hand your iPad to your teacher</span>
                </p>
            </div>
            <div style="flex-grow: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; text-align: center; padding: 5px 0;">
                <h1 style="color: ${textColor}; font-size: clamp(1.5rem, min(7vw, 7vh), 4rem); margin: 0 0 10px 0; line-height: 1.1; width: 100%; word-break: break-word; overflow-wrap: break-word; hyphens: auto;">
                    ${pass.studentDisplayName}
                </h1>
                <p style="color: ${textColor}; font-size: clamp(1.1rem, min(4vw, 4vh), 1.6rem); margin-bottom: 15px; word-break: break-word;">
                    Requests to go to <strong>${pass.destination}</strong>
                    ${displayTeacherName && displayTeacherName !== "Unknown" ? `<br><span style="font-size: 0.9em;">(${displayTeacherName})</span>` : ""}
                </p>
                ${teacherNoteHtml} ${extraInfoHtml} ${timeWarningHtml}
            </div>
            <div style="flex-shrink: 0; text-align: center; padding-top: 5px;">
                ${buttonsHtml}
                <p style="margin-top: 10px; font-size: 0.85rem; color: ${textColor}; opacity: 0.8;">
                    ${statusData.statusLevel === 'red' ? 'Teacher can override restriction from their Teacher Dashboard.' : ''}
                </p>
            </div>
        </div>
    `;
}

export function renderStudentActiveScreen(pass) {
    const container = document.getElementById("kiosk-main-widget");
    if (!container) return;

    container.style.backgroundColor = ""; 

    const hasArrived = !!pass.arrivedAt;
    const hasDeparted = !!pass.departedAt;
    const skipCheckIn = pass.requiresCheckIn === false || pass.type === "tardy";

    let titleHTML = ""; let timerHTML = ""; let instructionHTML = ""; let buttonHTML = "";

    if (skipCheckIn) {
        titleHTML = `<h2 style="color: #2e7d32; margin-top: 0; font-size: clamp(1.1rem, 3vh, 1.8rem); text-align: center; text-transform: uppercase;">ACTIVE PASS</h2>`;
        timerHTML = `<div id="student-timer-display" class="huge-timer" style="color: #333; text-align: center; margin: 5px 0;">00:00</div>`;
        instructionHTML = `<p style="color: #666; margin: 5px 0; font-weight: bold; text-align: center;">Return to your origin classroom when finished.</p>`;
        buttonHTML = `<button id="btn-teacher-return" data-id="${pass.id}" class="toolbar-btn primary-btn" style="width: 100%; padding: 15px; font-size: 1.2rem; background-color: #d32f2f; color: white; border: none; border-radius: 8px; cursor: pointer;">🛑 End Pass</button>`;
    } else if (hasDeparted) {
        titleHTML = `<h2 style="color: #e65100; margin-top: 0; font-size: clamp(1.1rem, 3vh, 1.8rem); text-align: center; text-transform: uppercase;">RETURNING TO CLASS</h2>`;
        timerHTML = `<div id="student-timer-display" class="huge-timer" style="color: #333; text-align: center; margin: 5px 0;">00:00</div>`;
        instructionHTML = `<p style="color: #666; margin: 5px 0; font-weight: bold; text-align: center;">Proceed directly back to your origin classroom.</p>`;
        buttonHTML = `<button id="btn-teacher-return" data-id="${pass.id}" class="toolbar-btn primary-btn" style="width: 100%; padding: 15px; font-size: 1.2rem; background-color: #d32f2f; color: white; border: none; border-radius: 8px; cursor: pointer;">🛑 End Pass</button>`;
    } else if (hasArrived) {
        let arrivalTime = "Just now";
        if (pass.arrivedAt && typeof pass.arrivedAt.toDate === 'function') {
            arrivalTime = pass.arrivedAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        titleHTML = `<h2 style="color: #1976d2; margin-top: 0; font-size: clamp(1.1rem, 3vh, 1.8rem); text-align: center; text-transform: uppercase;">AT DESTINATION</h2>`;
        timerHTML = `<div style="font-size: clamp(1.5rem, 4vh, 2rem); font-weight: bold; color: #1976d2; margin: 5px 0; text-align: center;">Checked In</div><div style="font-size: clamp(1rem, 2vh, 1.1rem); color: #555; margin-bottom: 5px; text-align: center;">Arrival: ${arrivalTime}</div>`;
        instructionHTML = `<p style="color: #666; margin: 5px 0; font-weight: bold; text-align: center;">Destination Teacher: Click below when student leaves.</p>`;
        buttonHTML = `<button id="btn-teacher-depart" data-id="${pass.id}" class="toolbar-btn primary-btn" style="width: 100%; padding: 15px; font-size: 1.2rem; background-color: #f57c00; color: white; border: none; border-radius: 8px; cursor: pointer;">🚶 Depart Student</button>`;
    } else {
        titleHTML = `<h2 style="color: #e65100; margin-top: 0; font-size: clamp(1.1rem, 3vh, 1.8rem); text-align: center; text-transform: uppercase;">ACTIVE PASS</h2>`;
        timerHTML = `<div id="student-timer-display" class="huge-timer" style="color: #333; text-align: center; margin: 5px 0;">00:00</div>`;
        instructionHTML = `<p style="color: #666; margin: 5px 0; font-weight: bold; text-align: center;">Proceed directly to your destination.</p>`;
        buttonHTML = `<button id="btn-teacher-checkin" data-id="${pass.id}" class="toolbar-btn primary-btn" style="width: 100%; padding: 15px; font-size: 1.2rem; background-color: #1976d2; color: white; border: none; border-radius: 8px; cursor: pointer;">🏢 Check In Student</button>`;
    }

    let originText = pass.originRoom || "Unknown";
    if (pass.originTeacherLastName && pass.originTeacherLastName !== "Unknown" && pass.originTeacherLastName !== "No Receiving Teacher") originText += ` (${pass.originTeacherLastName})`;

    container.innerHTML = `
        <div class="active-pass-container" style="width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; padding: 10px; overflow: hidden; background: #fff;">
            <div style="flex-shrink: 0; width: 100%; text-align: center;">${titleHTML}</div>
            <div style="flex-grow: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; padding: 5px 0;">
                <h1 style="margin: 0 0 10px 0; color: #111; text-transform: uppercase; font-weight: 900; line-height: 1.1; font-size: clamp(1.5rem, min(7vw, 7vh), 4rem); text-align: center; width: 100%; word-break: break-word; overflow-wrap: break-word; hyphens: auto;">
                    ${pass.studentDisplayName || "Student"}
                </h1>
                <div style="background: rgba(0,0,0,0.04); padding: 10px; border-radius: 8px; text-align: center; border: 1px solid rgba(0,0,0,0.05); width: 100%; max-width: 100%; box-sizing: border-box;">
                    <div style="font-size: clamp(1rem, 3vh, 1.2rem); color: #333; margin-bottom: 5px; word-break: break-word;">
                        To: <strong style="color: #1976d2;">${pass.destination}</strong>
                    </div>
                    <div style="font-size: clamp(1rem, 3vh, 1.1rem); color: #555; word-break: break-word;">
                        From: <strong>${originText}</strong>
                    </div>
                </div>
            </div>
            <div style="flex-shrink: 0; width: 100%; text-align: center; padding-top: 5px;">
                ${timerHTML} ${instructionHTML}
                <div style="margin-top: 10px;">${buttonHTML}</div>
            </div>
        </div>
    `;
}