// public/js/modules/pass-engine/pe-roster.js
import { db } from "../../firebase-config.js";
import { 
    collection, 
    query, 
    where, 
    getDocs 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/**
 * Fetches a student's full profile (including schedule) based on their email
 */
export async function fetchStudentProfileByEmail(email) {
    try {
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("role", "==", "student"), where("email", "==", email));
        const snapshot = await getDocs(q);
        
        if (!snapshot.empty) {
            return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
        }
        return null;
    } catch (error) {
        console.error("Error fetching student profile:", error);
        return null;
    }
}

/**
 * Fetches the entire student roster for the Autocomplete UI
 */
export async function fetchAllStudents() {
    const cachedStudents = sessionStorage.getItem("cachedStudentRoster");
    if (cachedStudents) {
        console.log("⚡ [CACHE HIT] Loaded student roster instantly from local memory!");
        return JSON.parse(cachedStudents); 
    }

    try {
        console.log("☁️ [CACHE MISS] Downloading entire student roster from Firebase...");
        
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("role", "==", "student"));
        const snapshot = await getDocs(q);
        const students = [];
        
        snapshot.forEach(doc => {
            const data = doc.data();
            const sName = data.displayName || data.name || data.studentName || data.Name || data['Student Name'] || "Unknown Student";
            let sEmail = null;

            if (doc.id.includes('@')) {
                sEmail = doc.id;
            }

            if (!sEmail) {
                sEmail = data.email || data.Email || data.studentEmail || data['Student Email'] || data['Email Address'];
            }

            if (!sEmail) {
                const searchForEmail = (obj) => {
                    for (let key in obj) {
                        if (typeof obj[key] === 'string' && obj[key].includes('@')) return obj[key];
                        if (typeof obj[key] === 'object' && obj[key] !== null) {
                            const found = searchForEmail(obj[key]);
                            if (found) return found;
                        }
                    }
                    return null;
                };
                sEmail = searchForEmail(data);
            }
            
            if (sName !== "Unknown Student") {
                students.push({ 
                    id: doc.id, 
                    displayName: sName, 
                    email: sEmail || "No Email Attached" 
                });
            }
        });
        
        const finalSortedList = students.sort((a, b) => a.displayName.localeCompare(b.displayName));
        
        sessionStorage.setItem("cachedStudentRoster", JSON.stringify(finalSortedList));
        
        return finalSortedList;

    } catch (error) {
        console.error("Error fetching all students:", error);
        return [];
    }
}