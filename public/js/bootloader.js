// =====================================================================
// 🚀 STUDENT BOOTLOADER
// FILE: public/js/bootloader.js
// =====================================================================
import { initAuthListener, handleGoogleLogin } from "./modules/auth-roles.js"; 
import * as StudentHub from "../hubs/student-hub.js";

// Make the Hub globally available so HTML buttons can talk to it
window.StudentHub = StudentHub;

document.addEventListener("DOMContentLoaded", () => {
    
    // 1. Wire up your existing Google Login Button
    const loginBtn = document.getElementById("btn-google-login");
    if (loginBtn) {
        loginBtn.addEventListener("click", handleGoogleLogin);
    }

    // 2. Start your existing Auth Listener looking for a "student"
    initAuthListener("student", (user, role) => {
        console.log(`✅ Logged in successfully as: ${user.displayName || user.email}`);

        // 🌟 THE FIX: Save the user to the global window object so the orchestrator can find them!
        window.currentUser = user;

        // 3. The user is logged in! Now pass them to your Student Hub to build the UI.
        StudentHub.renderStudentHeader(user);
        StudentHub.renderStudentDashboard(user); 
        StudentHub.initializeRotationDayEngine();

        // 🌟 NEW: Trigger the recovery engine to catch interrupted passes on refresh
        StudentHub.checkAndRecoverActivePass(user.email);
    });
});