// public/js/main-student/boot-engine.js
import { handleGoogleLogin, initAuthListener } from "../modules/auth-roles.js";
import { renderHeader } from "../modules/ui-widgets.js";
import { 
    renderStudentIdleScreen, renderStudentSidebar, renderMapModal, 
    renderStudentWaitingScreen, renderStudentWaitlistScreen, 
    renderStudentAcceptScreen, renderStudentActiveScreen, 
    renderStudentBlindRestrictionScreen, renderStudentYellowWarningScreen, 
    initializeRotationDayEngine, calculateDynamicQueuePosition 
} from "../modules/student-ui.js";
import { listenToStudentPass, fetchStudentProfileByEmail } from "../modules/pass-engine.js";
import { initLockdownListener } from "../features/f-lockdowns.js";
import { initAnnouncementsListener, initProxyPassListener } from "./message-center.js";
import { fetchTodaysSchedule, evaluateCurrentTime, getAdjustedNow } from "../modules/time-engine.js";
import { db } from "../firebase-config.js";
import { doc, onSnapshot, collection, query, where } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let activeTimerInterval = null; 
let elapsedSeconds = 0;

/**
 * 🚀 Kicks off the login sequence or intercepts for Virtual Kiosk (Proxy) Mode
 */
export function bootStudentApp() {
    const urlParams = new URLSearchParams(window.location.search);
    const isProxy = urlParams.get('proxy') === 'true';
    const proxyName = urlParams.get('studentName');
    const proxyEmail = urlParams.get('studentEmail');

    if (isProxy) {
        console.log("Running in VIRTUAL KIOSK Mode for:", proxyName);
        document.getElementById("screen-login").style.display = "none";
        document.getElementById("screen-dashboard").style.display = "";
        document.body.style.border = "4px solid var(--pirate-red)";
        const fakeUser = { displayName: proxyName, email: proxyEmail };
        initStudentAppCore(fakeUser, "student", isProxy);
    } else {
        const btnLogin = document.getElementById("btn-google-login");
        if (btnLogin) btnLogin.addEventListener("click", handleGoogleLogin);
        
        initAuthListener("student", async (user, role) => {
            initStudentAppCore(user, role, false);
        });
    }
}

/**
 * 🧠 The Core Engine: Fetches schedules, builds the UI, and listens to the active pass
 */
async function initStudentAppCore(user, role, isProxy) {
    window.currentUser = user;
    renderHeader(user, role);
    
    if (isProxy) {
        const headerName = document.getElementById("header-name");
        if (headerName) headerName.innerText = `${user.displayName} (Virtual Kiosk)`;
        const btnLogout = document.getElementById("btn-logout");
        if (btnLogout) btnLogout.style.display = 'none'; 
    }

    renderMapModal();
    
    const withTimeout = (promise, fallback, ms = 2000) => {
        return Promise.race([
            promise,
            new Promise(resolve => setTimeout(() => resolve(fallback), ms))
        ]);
    };

    console.log("🚀 Fetching student profile...");
    const studentProfile = await withTimeout(
        fetchStudentProfileByEmail(user.email), 
        { email: user.email, schedule: {} } 
    );
    window.currentStudentProfile = studentProfile; 
    
    renderStudentSidebar(studentProfile);
    initializeRotationDayEngine(db, onSnapshot, doc);

    // 🎯 LIVE LUNCH TRACK LISTENER
    onSnapshot(doc(db, "settings", "bell_schedule"), (docSnap) => {
        if (docSnap.exists() && docSnap.data().teacherLunchTracks) {
            window.liveTeacherLunchMap = docSnap.data().teacherLunchTracks;
        } else {
            window.liveTeacherLunchMap = {}; 
        }
    });

    let activeSchedulePeriods = null;
    
    console.log("🚀 Fetching today's schedule...");
    const todayScheduleInfo = await withTimeout(
        fetchTodaysSchedule("HS"),
        { isNoSchool: false, periods: {} } 
    );
    
    if (todayScheduleInfo.isNoSchool) {
        const container = document.getElementById("kiosk-main-display");
        if (container) {
            container.innerHTML = `
                <div class="panel text-center" style="border-top: 5px solid var(--pirate-red); padding: 40px;">
                    <h2>🛑 School is Not in Session</h2>
                    <p style="font-size: 1.2rem; color: #555;">Passes cannot be issued outside of school operation hours.</p>
                </div>`;
        }
        return; 
    } else {
        activeSchedulePeriods = todayScheduleInfo.periods;
    }

    initAnnouncementsListener(window.currentUser);
    const targetStudentEmail = window.currentStudentProfile?.email || window.currentUser?.email;
    initProxyPassListener(targetStudentEmail);
    initLockdownListener();

    setInterval(() => {
        if (!activeSchedulePeriods) return;

        let studentLunchTrack = null;
        if (window.currentStudentProfile && window.currentStudentProfile.schedule && window.liveTeacherLunchMap) {
            const p6Class = window.currentStudentProfile.schedule["Period 6"] || window.currentStudentProfile.schedule["6"];
            if (p6Class && p6Class.teacher) studentLunchTrack = window.liveTeacherLunchMap[p6Class.teacher] || "A";
        }

        const timeMetrics = evaluateCurrentTime(activeSchedulePeriods, studentLunchTrack);
        window.currentTimeState = timeMetrics; 

        if (typeof window.updateStudentScheduleWidget === "function") window.updateStudentScheduleWidget(timeMetrics);
        
        const useBtn = document.getElementById("btn-use-scheduled-pass");
        if (useBtn && window.currentActivePass && window.currentActivePass.status === "scheduled") {
            const pass = window.currentActivePass;
            let canUse = false;
            const currentPeriodCheck = timeMetrics?.activeBasePeriod || timeMetrics?.currentPeriod;
            
            if (pass.scheduledWhen === "class_period" && currentPeriodCheck == pass.scheduledPeriod) {
                canUse = true; 
            } else if (pass.scheduledWhen === "specific_time" && pass.scheduledTime) {
                const now = getAdjustedNow();
                const passTime = new Date(`${pass.scheduledDate || now.toISOString().split('T')[0]}T${pass.scheduledTime}`);
                if (now >= new Date(passTime.getTime() - 5 * 60000)) canUse = true;
            } else if (pass.scheduledWhen === "available" || (!pass.scheduledTime && !pass.scheduledPeriod)) {
                canUse = true; 
            }
            useBtn.style.display = canUse ? "block" : "none";
        }
        
        document.querySelectorAll("*").forEach(el => {
            if (el.innerHTML === "⏳ Synchronizing Time Engine...") el.style.display = "none";
        });
        
    }, 1000);

    const activeListenerId = window.currentStudentProfile?.id || user.uid;
    let activeWaitlistListener = null; 

    listenToStudentPass(activeListenerId, (currentPass) => {
        clearInterval(activeTimerInterval);

        if (activeWaitlistListener && (!currentPass || currentPass.status !== "waitlist")) {
            activeWaitlistListener(); 
            activeWaitlistListener = null;
        }

        window.currentActivePass = currentPass;

        if (!currentPass) {
            renderStudentIdleScreen();
            renderStudentSidebar(window.currentStudentProfile); 
            if (typeof window.renderMessageCenter === "function") window.renderMessageCenter();
        }
        else if (currentPass.status === "scheduled") {
            const renderer = (typeof renderStudentScheduledScreen === "function") ? renderStudentScheduledScreen : window.renderStudentScheduledScreen;
            if (typeof renderer === "function") renderer(currentPass);
            else if (typeof window.fallbackRenderScheduledScreen === "function") window.fallbackRenderScheduledScreen(currentPass);
            if (typeof window.renderMessageCenter === "function") window.renderMessageCenter();
        }
        else if (currentPass.status === "waitlist") {
            renderStudentWaitlistScreen(currentPass);
            if (!activeWaitlistListener) {
                const q = query(collection(db, "passes"), where("status", "==", "waitlist"), where("destination", "==", currentPass.destination));
                activeWaitlistListener = onSnapshot(q, (snapshot) => {
                    const allWaiting = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                    const newPos = calculateDynamicQueuePosition(currentPass, allWaiting);
                    const posEl = document.getElementById("queue-pos-display");
                    if (posEl) posEl.innerText = `#${newPos}`;
                });
            }
        }
        else if (currentPass.status === "pending_student") {
            renderStudentAcceptScreen(currentPass);
            if (typeof window.renderMessageCenter === "function") window.renderMessageCenter(); 
        }
        else if (currentPass.status === "pending_restricted") {
            renderStudentBlindRestrictionScreen(currentPass);
            if (typeof window.renderMessageCenter === "function") window.renderMessageCenter(); 
        }
        else if (currentPass.status === "pending_warning") {
            renderStudentYellowWarningScreen(currentPass);
            if (typeof window.renderMessageCenter === "function") window.renderMessageCenter(); 
        }
        else if (currentPass.status.startsWith("pending")) {
            const statusData = {
                statusLevel: currentPass.restrictionLevel || 'green',
                restrictionType: currentPass.restrictionType || null,
                recentTravels: currentPass.recentTravels || [],
                waitlistPosition: currentPass.waitlistPosition || null
            };
            renderStudentWaitingScreen(currentPass, statusData);
            if (typeof window.renderMessageCenter === "function") window.renderMessageCenter(); 
        }
        else if (currentPass.status === "active" || currentPass.status === "active_bypassed") {
            renderStudentActiveScreen(currentPass);
            let startTime = getAdjustedNow();
            if (currentPass.departedAt) startTime = currentPass.departedAt.toDate(); 
            else if (currentPass.acceptedAt) startTime = currentPass.acceptedAt.toDate(); 
            else if (currentPass.createdAt) startTime = currentPass.createdAt.toDate();

            activeTimerInterval = setInterval(() => {
                elapsedSeconds = Math.floor((getAdjustedNow() - startTime) / 1000);
                if (elapsedSeconds < 0) elapsedSeconds = 0; 
                const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
                const secs = String(elapsedSeconds % 60).padStart(2, '0');
                
                const timerDisplay = document.getElementById("student-timer-display");
                if (timerDisplay) {
                    timerDisplay.innerText = `${mins}:${secs}`;
                    if (elapsedSeconds > 300) { 
                        timerDisplay.style.color = "var(--pirate-red)";
                        timerDisplay.classList.add("pulse-warning");
                    }
                }
            }, 1000);
        }
    });
}