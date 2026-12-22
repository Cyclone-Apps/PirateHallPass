// js/modules/auth-roles.js
import { auth, db } from "../firebase-config.js";
import { 
    GoogleAuthProvider, 
    signInWithPopup, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { doc, getDoc, setDoc, collection, getDocs, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// 🌟 NEW: Import the Waiting Hub for the download buttons
import * as WaitingHub from "../../hubs/waiting-hub.js";

const provider = new GoogleAuthProvider();

// Create a global container for our active memory
window.restrictionCache = {};

// Logs the user in with Google (Using Popup)
export async function handleGoogleLogin() {
    const btn = document.getElementById("btn-google-login");
    btn.innerText = "⏳ Opening Google...";
    
    try {
        await signInWithPopup(auth, provider);
        btn.innerText = "✅ Logged in! Checking database...";
    } catch (error) {
        btn.innerText = "❌ Sign in with Google";
        alert("Login Error: " + error.message);
    }
}

// Logs the user out
export async function handleLogout() {
    try {
        await signOut(auth);
        window.location.reload();
    } catch (error) {
        console.error("Logout Error:", error);
    }
}

// Listens for auth state and checks user role
export function initAuthListener(requiredRole, onAuthenticated) {
    onAuthStateChanged(auth, async (user) => {
        const loginScreen = document.getElementById("screen-login");
        const dashboardScreen = document.getElementById("screen-dashboard");
        const btn = document.getElementById("btn-google-login");

        if (user) {
            
            // ==========================================
            // 🎓 STUDENT LOGIN BYPASS & SPOOF MODE
            // ==========================================
            if (requiredRole === "student") {
                // 🕵️‍♂️ THE IMPERSONATOR CHECK
                if (user.email.toLowerCase() === "website@postville.k12.ia.us") {
                    if (btn) btn.innerText = "🕵️‍♂️ Dev Mode: Select Student...";
                    // Stop the normal login and launch the spoof modal
                    launchSpoofModal(onAuthenticated, loginScreen, dashboardScreen);
                    return; 
                }

                // Normal Student Login
                if(btn) btn.innerText = "✅ Student Authenticated!";
                loginScreen.style.display = "none";
                dashboardScreen.style.display = "";
                onAuthenticated(user, "student");
                return; 
            }

            // ==========================================
            // 👨‍🏫 STAFF LOGIN CHECK
            // ==========================================
            
            // 🕵️‍♂️ THE IMPERSONATOR CHECK (TEACHER MODE)
            if (requiredRole === "teacher" && user.email.toLowerCase() === "website@postville.k12.ia.us") {
                if (btn) btn.innerText = "🕵️‍♂️ Dev Mode: Select Teacher...";
                // Stop normal login and launch the Teacher spoof modal
                launchTeacherSpoofModal(onAuthenticated, loginScreen, dashboardScreen);
                return; 
            }

            if(btn) btn.innerText = "🔍 Checking Staff Directory...";
            
            try {
                const userEmail = user.email.toLowerCase();
                const userRef = doc(db, "users", userEmail);
                const userSnap = await getDoc(userRef);

                let role = ""; 
                
                if (userSnap.exists()) {
                    role = userSnap.data().role;
                    if(btn) btn.innerText = `✅ Role found: ${role}`;
                } else {
                    // KICK OUT UNAUTHORIZED USERS
                    if(btn) btn.innerText = "🛑 Access Denied";
                    alert(`ACCESS DENIED!\n\nYour account (${userEmail}) is not registered as a staff member in the system.\n\nPlease see Mr. Orr to be added.`);
                    await signOut(auth);
                    
                    loginScreen.style.display = "flex";
                    dashboardScreen.style.display = "none";
                    btn.innerText = "Sign in with Google";
                    return; 
                }

                // Verify they are on the right page
                if (requiredRole === "admin" && role !== "admin") {
                    if(btn) btn.innerText = "🛑 Access Denied";
                    alert(`ACCESS DENIED!\n\nYou are logged in as a "${role}", but this page requires Admin access.\n\nPlease see Mr. Orr if you need your permissions upgraded.`);
                    await signOut(auth);
                    return; 
                }

                // Authentication passed! Update UI.
                loginScreen.style.display = "none";
                dashboardScreen.style.display = "";
                
                onAuthenticated(user, role);

            } catch (error) {
                if(btn) btn.innerText = "❌ Database Error";
                alert("Firestore Error: " + error.message);
            }
        } else {
            // Not logged in
            loginScreen.style.display = "flex";
            dashboardScreen.style.display = "none";
            if(btn) btn.innerText = "Sign in with Google";
        }
    });
}

// ==========================================
// 🕵️‍♂️ DEV MODE: STUDENT IMPERSONATOR UI
// ==========================================
async function launchSpoofModal(onAuthenticated, loginScreen, dashboardScreen) {
    const modal = document.createElement("div");
    modal.id = "spoof-modal";
    modal.style.cssText = "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.9); display: flex; align-items: center; justify-content: center; z-index: 9999;";
    
    // 🌟 NEW: Added the "Download List" button to the UI
    modal.innerHTML = `
        <div style="background: white; padding: 30px; border-radius: 8px; width: 90%; max-width: 450px; text-align: left; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
            <h2 style="margin: 0 0 10px 0; color: var(--pirate-red, #c62828);">🕵️‍♂️ Student Impersonator</h2>
            <p style="color: #555; margin-bottom: 20px; font-size: 0.9rem;">You logged in with the developer account. Click below to fetch the student directory, then search.</p>
            
            <button id="btn-fetch-students" style="margin-bottom: 15px; padding: 10px; width: 100%; background: #1976d2; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer;">
                📥 Download Student Directory
            </button>

            <label style="font-weight: bold; font-size: 0.85rem; color: #333;">Search Student:</label>
            <input list="spoof-student-list" id="spoof-student-input" placeholder="Download directory first..." disabled style="width: 100%; padding: 12px; margin-top: 5px; border-radius: 4px; border: 1px solid #ccc; font-size: 1rem; background: #f0f0f0;">
            
            <datalist id="spoof-student-list"></datalist>

            <button id="btn-spoof-login" style="margin-top: 25px; padding: 15px; width: 100%; background: #2e7d32; color: white; border: none; border-radius: 6px; font-size: 1.1rem; font-weight: bold; cursor: pointer;">
                🚀 Login as Student
            </button>
            <button id="btn-spoof-cancel" style="margin-top: 10px; padding: 10px; width: 100%; background: transparent; color: #666; border: none; cursor: pointer; text-decoration: underline;">
                Cancel & Sign Out
            </button>
        </div>
    `;
    
    document.body.appendChild(modal);

    // 🌟 NEW: The download is now triggered manually by the button
    document.getElementById("btn-fetch-students").addEventListener("click", async () => {
        const fetchBtn = document.getElementById("btn-fetch-students");
        const searchInput = document.getElementById("spoof-student-input");
        const datalist = document.getElementById("spoof-student-list");

        WaitingHub.showLoading(WaitingHub.WAITING_MESSAGES.DOWNLOADING_STUDENTS, 1500);
        fetchBtn.innerText = "⏳ Downloading...";
        fetchBtn.disabled = true;

        try {
            const q = query(collection(db, "users"), where("role", "==", "student"));
            const querySnapshot = await getDocs(q); 
            
            datalist.innerHTML = ""; // Clear existing just in case
            querySnapshot.forEach((docSnap) => {
                const student = docSnap.data();
                const option = document.createElement("option");
                const displayName = student.displayName || (student.firstName + ' ' + student.lastName) || "Unknown Student";
                option.value = `${displayName} (${docSnap.id})`;
                datalist.appendChild(option);
            });

            // Unlock the input
            searchInput.disabled = false;
            searchInput.placeholder = "Type a name or email...";
            searchInput.style.background = "#fff";
            fetchBtn.innerText = "✅ Directory Loaded!";
        } catch (error) {
            console.warn("Could not load student list for spoofing:", error);
            fetchBtn.innerText = "❌ Download Failed";
            fetchBtn.disabled = false;
        } finally {
            WaitingHub.hideLoading();
        }
    });

    // Handle the "Login as Student" button click
    document.getElementById("btn-spoof-login").addEventListener("click", () => {
        const inputVal = document.getElementById("spoof-student-input").value;
        if (!inputVal) return alert("Please select or type a student first!");

        localStorage.clear();
        sessionStorage.clear();
        console.log("🧹 Cleared local and session storage for a clean spoof session.");

        let spoofName = inputVal.split("(")[0].trim();
        let spoofEmail = inputVal.includes("(") ? inputVal.split("(")[1].replace(")", "").trim() : "spoof@postville.k12.ia.us";

        const mockUser = {
            uid: "spoof_" + Date.now(),
            email: spoofEmail,
            displayName: spoofName,
            photoURL: ""
        };

        document.body.removeChild(modal);
        loginScreen.style.display = "none";
        dashboardScreen.style.display = "";
        
        console.log("🕵️‍♂️ Spoofing active for:", mockUser.displayName);
        onAuthenticated(mockUser, "student");
    });

    // Handle Cancel
    document.getElementById("btn-spoof-cancel").addEventListener("click", () => {
        document.body.removeChild(modal);
        handleLogout(); 
    });
}

// ==========================================
// 🕵️‍♂️ DEV MODE: TEACHER IMPERSONATOR UI
// ==========================================
async function launchTeacherSpoofModal(onAuthenticated, loginScreen, dashboardScreen) {
    const modal = document.createElement("div");
    modal.id = "spoof-teacher-modal";
    modal.style.cssText = "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.9); display: flex; align-items: center; justify-content: center; z-index: 9999;";
    
    // 🌟 NEW: Added the "Download List" button to the Teacher UI
    modal.innerHTML = `
        <div style="background: white; padding: 30px; border-radius: 8px; width: 90%; max-width: 450px; text-align: left; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
            <h2 style="margin: 0 0 10px 0; color: var(--pirate-red, #c62828);">🕵️‍♂️ Teacher Impersonator</h2>
            <p style="color: #555; margin-bottom: 20px; font-size: 0.9rem;">You logged in with the developer account. Click below to fetch the teacher directory, then search.</p>
            
            <button id="btn-fetch-teachers" style="margin-bottom: 15px; padding: 10px; width: 100%; background: #1976d2; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer;">
                📥 Download Teacher Directory
            </button>

            <label style="font-weight: bold; font-size: 0.85rem; color: #333;">Search Teacher:</label>
            <input list="spoof-teacher-list" id="spoof-teacher-input" placeholder="Download directory first..." disabled style="width: 100%; padding: 12px; margin-top: 5px; border-radius: 4px; border: 1px solid #ccc; font-size: 1rem; background: #f0f0f0;">
            
            <datalist id="spoof-teacher-list"></datalist>

            <button id="btn-spoof-teacher-login" style="margin-top: 25px; padding: 15px; width: 100%; background: #c62828; color: white; border: none; border-radius: 6px; font-size: 1.1rem; font-weight: bold; cursor: pointer;">
                🚀 Login as Teacher
            </button>
            <button id="btn-spoof-teacher-cancel" style="margin-top: 10px; padding: 10px; width: 100%; background: transparent; color: #666; border: none; cursor: pointer; text-decoration: underline;">
                Cancel & Sign Out
            </button>
        </div>
    `;
    
    document.body.appendChild(modal);

    // 🌟 NEW: The teacher download is also triggered manually by the button
    document.getElementById("btn-fetch-teachers").addEventListener("click", async () => {
        const fetchBtn = document.getElementById("btn-fetch-teachers");
        const searchInput = document.getElementById("spoof-teacher-input");
        const datalist = document.getElementById("spoof-teacher-list");

        WaitingHub.showLoading(WaitingHub.WAITING_MESSAGES.DOWNLOADING_TEACHERS, 1500);
        fetchBtn.innerText = "⏳ Downloading...";
        fetchBtn.disabled = true;

        try {
            const q = query(collection(db, "users"), where("role", "==", "teacher"));
            const querySnapshot = await getDocs(q); 
            
            datalist.innerHTML = "";
            querySnapshot.forEach((docSnap) => {
                const teacher = docSnap.data();
                const option = document.createElement("option");
                const displayName = teacher.displayName || (teacher.firstName + ' ' + teacher.lastName) || "Unknown Teacher";
                option.value = `${displayName} (${docSnap.id})`; 
                datalist.appendChild(option);
            });

            searchInput.disabled = false;
            searchInput.placeholder = "Type a name or email...";
            searchInput.style.background = "#fff";
            fetchBtn.innerText = "✅ Directory Loaded!";
        } catch (error) {
            console.warn("Could not load teacher list for spoofing:", error);
            fetchBtn.innerText = "❌ Download Failed";
            fetchBtn.disabled = false;
        } finally {
            WaitingHub.hideLoading();
        }
    });

    // Handle the "Login as Teacher" button click
    document.getElementById("btn-spoof-teacher-login").addEventListener("click", () => {
        const inputVal = document.getElementById("spoof-teacher-input").value;
        if (!inputVal) return alert("Please select or type a teacher first!");

        let spoofName = inputVal.split("(")[0].trim();
        let spoofEmail = inputVal.includes("(") ? inputVal.split("(")[1].replace(")", "").trim() : "spoof-teacher@postville.k12.ia.us";

        const mockUser = {
            uid: "spoof_" + Date.now(),
            email: spoofEmail,
            displayName: spoofName,
            photoURL: ""
        };

        document.body.removeChild(modal);
        loginScreen.style.display = "none";
        dashboardScreen.style.display = "";
        
        console.log("🕵️‍♂️ Spoofing active for:", mockUser.displayName);
        onAuthenticated(mockUser, "teacher");
    });

    // Handle Cancel
    document.getElementById("btn-spoof-teacher-cancel").addEventListener("click", () => {
        document.body.removeChild(modal);
        handleLogout(); 
    });
}