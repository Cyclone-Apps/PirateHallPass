// =====================================================================
// 📡 PASS ENGINE: REAL-TIME LISTENERS
// FILE: public/js/modules/pass-engine/pe-listeners.js
// =====================================================================
// This module handles all active subscriptions to the Firestore "passes" 
// collection. These functions use onSnapshot to provide real-time updates 
// to the UI without requiring manual refreshes.
// =====================================================================

import { db } from "../../firebase-config.js";
import { 
    collection, 
    query, 
    where, 
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ---------------------------------------------------------
// 1. GLOBAL STATE & REFERENCES
// ---------------------------------------------------------
const passesRef = collection(db, "passes");

// 🛑 Global Kill Switch for Zombie Listeners
// Exported so the main bootloader can shut it down if the student logs out
export let activeStudentPassListener = null;


// ---------------------------------------------------------
// 2. TEACHER / ADMIN DASHBOARD LISTENERS
// ---------------------------------------------------------

/**
 * 📡 listenToPendingPasses
 * Pulls pending AND waitlisted passes for the Teacher UI.
 * Automatically calculates true queue positions in memory.
 */
export function listenToPendingPasses(callback) {
    const q = query(passesRef, where("status", "in", ["pending", "pending_student", "pending_restricted", "pending_warning", "waitlist"]));
    
    return onSnapshot(q, (snapshot) => {
        const passes = [];
        snapshot.forEach((doc) => {
            passes.push({ id: doc.id, ...doc.data() });
        });

        // ==============================================================
        // 🟢 DYNAMIC WAITLIST CALCULATION FOR TEACHER/ADMIN UI
        // ==============================================================
        const waitlistPasses = passes.filter(p => p.status === "waitlist");
        
        passes.forEach(pass => {
            if (pass.status === "waitlist") {
                // Find everyone waiting for this exact same room
                const sameRoom = waitlistPasses.filter(p => p.destination === pass.destination);
                
                // Sort them by time created (oldest first)
                sameRoom.sort((a, b) => {
                    const timeA = a.createdAt?.toDate?.() || new Date(0);
                    const timeB = b.createdAt?.toDate?.() || new Date(0);
                    return timeA - timeB;
                });
                
                // Find this specific pass's index in that line
                const truePosition = sameRoom.findIndex(p => p.id === pass.id) + 1;
                
                // 🪄 OVERWRITE the static database number with the true dynamic number in memory!
                pass.queuePosition = truePosition; 
            }
        });

        callback(passes); 
    }, (error) => {
        console.error("Error listening to pending passes:", error);
    });
}

/**
 * 📡 listenToActivePasses
 * Listens for currently moving students.
 */
export function listenToActivePasses(callback) {
    const q = query(passesRef, where("status", "in", ["active", "active_bypassed"]));
    
    return onSnapshot(q, (snapshot) => {
        const passes = [];
        snapshot.forEach((doc) => passes.push({ id: doc.id, ...doc.data() }));
        callback(passes); 
    });
}

/**
 * 📡 listenToBypassedPasses
 * Listens for Bypassed OR Fraudulent Passes for the Admin Dashboard review column.
 */
export function listenToBypassedPasses(callback) {
    const q = query(passesRef, where("status", "in", ["active_bypassed", "returned_bypassed", "fraudulent_review"]));
    
    return onSnapshot(q, (snapshot) => {
        const passes = [];
        snapshot.forEach((doc) => {
            passes.push({ id: doc.id, ...doc.data() });
        });
        callback(passes);
    });
}

/**
 * 📡 listenToScheduledPasses
 * Monitors upcoming scheduled passes for the dashboard.
 */
export function listenToScheduledPasses(callback) {
    const q = query(passesRef, where("status", "==", "scheduled"));
    
    return onSnapshot(q, (snapshot) => {
        const passes = [];
        snapshot.forEach((doc) => {
            passes.push({ id: doc.id, ...doc.data() });
        });
        callback(passes);
    }, (error) => {
        console.error("Error listening to scheduled passes:", error);
    });
}

/**
 * 📡 listenToWaitlist
 * Listens for Waitlisted Passes for a specific room and sorts them by queue position.
 */
export function listenToWaitlist(roomId, callback) {
    const q = query(
        passesRef, 
        where("destination", "==", roomId), 
        where("status", "==", "waitlist")
    );
    return onSnapshot(q, (snapshot) => {
        const list = [];
        snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
        callback(list.sort((a, b) => a.queuePosition - b.queuePosition));
    });
}


// ---------------------------------------------------------
// 3. STUDENT KIOSK / APP LISTENERS
// ---------------------------------------------------------

/**
 * 📡 listenToStudentPass
 * The main engine for the student UI. It tracks a specific student's active, 
 * pending, or restricted passes and triggers the appropriate UI updates.
 */
export function listenToStudentPass(studentId, callback) {
    // 🛑 KILL SWITCH: Prevent memory leaks / double reads
    if (activeStudentPassListener) {
        console.log("🛑 MAIN ENGINE: Killing previous zombie listener to save database reads...");
        activeStudentPassListener();
    }

    console.log(`🎧 MAIN ENGINE: Listening for passes belonging to ID: ${studentId}`);
    
    // 🚀 OPTIMIZATION: Only ask Firebase for passes that are currently in play!
    const q = query(
        passesRef, 
        where("studentId", "==", studentId),
        where("status", "in", [
            "active", "active_bypassed", "pending", "pending_student", 
            "pending_restricted", "pending_warning", "scheduled", 
            "waitlist", "message_center"
        ])
    );
    
    activeStudentPassListener = onSnapshot(q, (snapshot) => {
        if (typeof window.showLoading === 'function') window.showLoading();
        else if (typeof showLoading === 'function') showLoading();

        console.log(`📦 MAIN ENGINE: Found ${snapshot.size} total passes for this ID in Firebase.`);
        let currentPass = null;
        
        snapshot.forEach((doc) => {
            const pass = { id: doc.id, ...doc.data() };
            console.log(`   🔍 Checking Pass: ${pass.id} | Status: ${pass.status} | Location: ${pass.uiLocation}`);
            
            if (pass.uiLocation === "message_center") {
                console.log(`      🚫 Skipped: Pass is still in the inbox.`);
                return; 
            }
            
            if (
                pass.status === "active" || pass.status === "active_bypassed" || 
                pass.status === "pending" || pass.status === "pending_student" || 
                pass.status === "pending_restricted" || pass.status === "pending_warning" || 
                pass.status === "scheduled" || pass.status === "waitlist" 
            ) {
                console.log(`      **✅ MATCH!** Loading this pass into the UI.`);
                currentPass = pass; 
            } else {
                console.log(`      ❌ Skipped: Pass has an invalid or expired status.`);
            }
        });
        
        if (!currentPass) console.log("   ⚠️ RESULT: No valid active passes found. Loading Idle Screen.");
        
        // 🚀 PERFORMANCE FIX: Yield the main thread!
        setTimeout(() => {
            callback(currentPass); 
            if (typeof window.hideLoading === 'function') window.hideLoading();
            else if (typeof hideLoading === 'function') hideLoading();
        }, 0);

    }, (error) => {
        console.error("Error listening to student pass:", error);
        if (typeof window.hideLoading === 'function') window.hideLoading();
        else if (typeof hideLoading === 'function') hideLoading();
    });

    return activeStudentPassListener;
}