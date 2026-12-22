// =====================================================================
// 🚫 PEER RESTRICTIONS CHECK (DATE-KEYED CACHE + OVERRIDE METADATA)
// FILE: public/js/student/peer-restrictions.js
// =====================================================================
import { db } from "../firebase-config.js";
import { collection, query, where, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Short-lived in-memory cache (5 mins) for active hallway peers' restriction lists
const PEER_CACHE_TTL_MS = 5 * 60 * 1000;
const peerListMemoryCache = new Map();

/**
 * Returns today's local YYYY-MM-DD key so LocalStorage refreshes once per school day
 * while still avoiding redundant Firestore reads during the day.
 */
function getTodayKey() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function getDailyStorageKey(studentEmail) {
    return `pirate_restrictions_${studentEmail.toLowerCase()}_${getTodayKey()}`;
}

/**
 * Removes outdated previous-day restriction keys for this student from LocalStorage.
 */
function pruneOldRestrictionKeys(studentEmail, currentKey) {
    const prefix = `pirate_restrictions_${studentEmail.toLowerCase()}`;
    try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const key = localStorage.key(i);
            if (key && key.startsWith(prefix) && key !== currentKey) {
                localStorage.removeItem(key);
            }
        }
    } catch (err) {
        console.warn("Unable to prune old restriction keys:", err);
    }
}

/**
 * Downloads the user's restricted list ONCE per day and saves it to LocalStorage.
 * If today's list is already cached, skips the database read entirely.
 */
export async function cacheUserRestrictionsOnce(studentEmail) {
    if (!studentEmail) return [];

    const storageKey = getDailyStorageKey(studentEmail);
    pruneOldRestrictionKeys(studentEmail, storageKey);

    const existingCache = localStorage.getItem(storageKey);
    if (existingCache) {
        console.log("✅ Today's peer restrictions already cached in LocalStorage.");
        try {
            return JSON.parse(existingCache);
        } catch {
            // Fall through and refresh if corrupted
        }
    }

    try {
        const userDocRef = doc(db, "users", studentEmail.toLowerCase());
        const userDocSnap = await getDoc(userDocRef);

        let noContactList = [];
        if (userDocSnap.exists()) {
            noContactList = userDocSnap.data().restrictions?.noContactPeers || [];
        }

        localStorage.setItem(storageKey, JSON.stringify(noContactList));
        console.log("⬇️ Today's peer restrictions downloaded and saved to LocalStorage.");
        return noContactList;
    } catch (error) {
        console.error("Error caching restrictions:", error);
        return [];
    }
}

/**
 * Fetches a hallway peer's noContactPeers list with a 5-minute in-memory TTL.
 */
async function getPeerNoContactList(peerEmail) {
    const normalized = String(peerEmail || "").toLowerCase().trim();
    if (!normalized) return [];

    const cached = peerListMemoryCache.get(normalized);
    if (cached && (Date.now() - cached.fetchedAt) < PEER_CACHE_TTL_MS) {
        return cached.list;
    }

    const peerDocSnap = await getDoc(doc(db, "users", normalized));
    const list = peerDocSnap.exists() ? (peerDocSnap.data().restrictions?.noContactPeers || []) : [];
    peerListMemoryCache.set(normalized, { list, fetchedAt: Date.now() });
    return list;
}

/**
 * Checks whether any student currently in the hallway (active OR active_bypassed)
 * has a no-contact restriction with the requesting student (bi-directional).
 *
 * Returns:
 *   { restricted: false }
 *   OR { restricted: true, peerId: string, peerName: string }
 */
export async function checkPeerRestrictions(studentEmail, studentDisplayName = "", studentId = "") {
    try {
        const currentIdentifiers = [studentId, studentEmail, studentDisplayName]
            .filter(Boolean)
            .map((id) => String(id).toLowerCase().trim());

        // Ensure today's restriction list is loaded
        const myRestrictions = await cacheUserRestrictionsOnce(studentEmail);

        // Query BOTH normal active passes and teacher-overridden active_bypassed passes
        const passesRef = collection(db, "passes");
        const activePassesQuery = query(
            passesRef,
            where("status", "in", ["active", "active_bypassed"])
        );
        const activePassesSnap = await getDocs(activePassesQuery);

        const activePasses = [];
        activePassesSnap.forEach((docSnap) => activePasses.push(docSnap.data()));

        for (const activePass of activePasses) {
            const activeEmail = (activePass.studentEmail || activePass.studentId || "").toLowerCase().trim();
            // Skip self
            if (activeEmail && activeEmail === String(studentEmail || "").toLowerCase().trim()) {
                continue;
            }

            const activeIdentifiers = [
                activePass.studentId,
                activePass.studentEmail,
                activePass.studentDisplayName,
                activePass.studentName
            ]
                .filter(Boolean)
                .map((id) => String(id).toLowerCase().trim());

            const peerId = activePass.studentEmail || activePass.studentId || "Unknown";
            const peerName = activePass.studentDisplayName || activePass.studentName || peerId;

            // Check 1: Are they on MY restricted list?
            if (myRestrictions.some((peerStr) => activeIdentifiers.includes(String(peerStr).toLowerCase().trim()))) {
                return { restricted: true, peerId, peerName };
            }

            // Check 2 (Bi-directional): Am I on THEIR restricted list?
            if (activeEmail) {
                const peerNoContactList = await getPeerNoContactList(activeEmail);
                if (peerNoContactList.some((peerStr) => currentIdentifiers.includes(String(peerStr).toLowerCase().trim()))) {
                    return { restricted: true, peerId, peerName };
                }
            }
        }

        return { restricted: false };
    } catch (error) {
        console.error("Error checking peer restrictions:", error);
        // Fail safe on error so a restricted student cannot slip through
        return {
            restricted: true,
            peerId: "Verification Error",
            peerName: "System Verification Unavailable"
        };
    }
}