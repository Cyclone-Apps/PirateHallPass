// Admin Pass History Controller (data, filtering, events)
// FILE: public/js/features/f-pass-history.js

import { db } from "../firebase-config.js";
import { doc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { fetchAdminPassHistory } from "../modules/pass-engine.js";
import { getAdjustedNow } from "../modules/time-engine.js";
import {
    toSafeDate,
    populateDatalist,
    renderAdminHistoryPasses,
    confirmHistoryAction
} from "./f-pass-history-ui.js";

let allAdminHistory = [];
let initialized = false;

const $ = (id) => document.getElementById(id);
const toLocalISO = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split("T")[0];

// Updates the status banner above the list
function setStatus(text, isError = false) {
    const el = $("admin-history-results-count");
    if (!el) return;
    el.innerText = text;
    el.style.color = isError ? "#c62828" : "";
}

// Fetches passes from Firestore for only the currently selected date range
async function loadSelectedDates() {
    const startVal = $("filter-history-start-date")?.value || null;
    const endVal = $("filter-history-end-date")?.value || null;

    setStatus("⏳ Loading passes for selected dates...");
    if ($("admin-history-list")) $("admin-history-list").innerHTML = "";

    try {
        const passes = await fetchAdminPassHistory(startVal, endVal);
        allAdminHistory = (Array.isArray(passes) ? passes : []).sort((a, b) => {
            const tA = (toSafeDate(a.returnedAt) || toSafeDate(a.createdAt))?.getTime() || 0;
            const tB = (toSafeDate(b.returnedAt) || toSafeDate(b.createdAt))?.getTime() || 0;
            return tB - tA;
        });
        applyFilters();
    } catch (err) {
        console.error("🔥 Error loading admin history:", err);
        setStatus("⚠️ Error loading passes. Please try again.", true);
    }
}

// Filters loaded passes in memory and updates datalists + cards
function applyFilters() {
    const startVal = $("filter-history-start-date")?.value || "";
    const endVal = $("filter-history-end-date")?.value || "";
    const studentVal = ($("filter-history-student")?.value || "").toLowerCase().trim();
    const teacherVal = ($("filter-history-teacher")?.value || "").toLowerCase().trim();
    const roomVal = ($("filter-history-room")?.value || "").toLowerCase().trim();

    const filtered = allAdminHistory.filter((p) => {
        if (startVal || endVal) {
            const d = toSafeDate(p.returnedAt) || toSafeDate(p.createdAt);
            if (!d) return false;
            const iso = toLocalISO(d);
            if ((startVal && iso < startVal) || (endVal && iso > endVal)) return false;
        }
        if (studentVal && !(p.studentDisplayName || p.studentName || "").toLowerCase().includes(studentVal)) {
            return false;
        }
        if (teacherVal) {
            const teacherMatch = [
                p.targetTeacher, p.originTeacher, p.originTeacherLastName,
                p.destTeacherLastName, p.senderName, p.editedBy
            ].some((t) => (t || "").toLowerCase().includes(teacherVal));
            if (!teacherMatch) return false;
        }
        if (roomVal) {
            const roomMatch = [p.destination, p.origin, p.originalDestination]
                .some((r) => (r || "").toLowerCase().includes(roomVal));
            if (!roomMatch) return false;
        }
        return true;
    });

    // Rebuild autocomplete options from matching results
    const students = new Set();
    const teachers = new Set();
    const rooms = new Set();

    filtered.forEach((p) => {
        if (p.studentDisplayName || p.studentName) students.add(p.studentDisplayName || p.studentName);
        [p.targetTeacher, p.originTeacher, p.originTeacherLastName, p.destTeacherLastName, p.senderName, p.editedBy]
            .forEach((t) => t && teachers.add(t));
        [p.destination, p.origin, p.originalDestination]
            .forEach((r) => r && rooms.add(r));
    });

    populateDatalist("list-history-students", students);
    populateDatalist("list-history-teachers", teachers);
    populateDatalist("list-history-rooms", rooms);

    setStatus(`Showing ${filtered.length} ${filtered.length === 1 ? "pass" : "passes"}`);
    renderAdminHistoryPasses(filtered, "admin-history-list");
}

// Deletes a single pass record after user confirmation
async function deletePass(passId) {
    const ok = await confirmHistoryAction(
        "Delete Pass",
        "Permanently delete this pass record? This cannot be undone.",
        "Delete"
    );
    if (!ok) return;

    try {
        await deleteDoc(doc(db, "passes", passId));
        allAdminHistory = allAdminHistory.filter((p) => p.id !== passId);
        applyFilters();
    } catch (err) {
        console.error("🔥 Error deleting pass:", err);
        setStatus("⚠️ Failed to delete pass. Check console.", true);
    }
}

// Wires up all click, date-change, and search-input listeners once
export function initAdminHistory() {
    if (initialized) return;
    initialized = true;

    document.addEventListener("click", async (e) => {
        const t = e.target;
        if (!t) return;

        // Open modal (defaults to Today only to minimize Firestore reads)
        if (t.id === "btn-open-admin-history") {
            const today = toLocalISO(getAdjustedNow());
            if ($("filter-history-start-date")) $("filter-history-start-date").value = today;
            if ($("filter-history-end-date")) $("filter-history-end-date").value = today;
            $("modal-admin-history")?.classList.remove("hidden");
            return loadSelectedDates();
        }

        if (t.id === "btn-close-admin-history") {
            $("modal-admin-history")?.classList.add("hidden");
            return;
        }

        // Clearing both dates warns before loading the entire school year
        if (t.id === "btn-clear-history-dates") {
            const ok = await confirmHistoryAction(
                "Load All Passes?",
                "Clearing both dates downloads the entire school year's passes. Pick a date range instead for faster loading.",
                "Load All"
            );
            if (!ok) return;
            if ($("filter-history-start-date")) $("filter-history-start-date").value = "";
            if ($("filter-history-end-date")) $("filter-history-end-date").value = "";
            return loadSelectedDates();
        }

        // Clear individual text filters
        const clearMap = {
            "btn-clear-history-student": "filter-history-student",
            "btn-clear-history-teacher": "filter-history-teacher",
            "btn-clear-history-room": "filter-history-room"
        };
        if (clearMap[t.id]) {
            if ($(clearMap[t.id])) $(clearMap[t.id]).value = "";
            return applyFilters();
        }

        // Card actions (edit / delete) and refresh
        const editBtn = t.closest(".btn-admin-edit-pass");
        if (editBtn) {
            if (typeof window.handleEditPass === "function") window.handleEditPass(editBtn.dataset.id);
            else setStatus("⚠️ Edit tool is unavailable.", true);
            return;
        }

        const deleteBtn = t.closest(".btn-admin-delete-pass");
        if (deleteBtn) return deletePass(deleteBtn.dataset.id);

        const refreshBtn = t.closest("#btn-refresh-admin-history");
        if (refreshBtn) {
            refreshBtn.style.transform = "rotate(360deg)";
            setTimeout(() => { refreshBtn.style.transform = "rotate(0deg)"; }, 300);
            return loadSelectedDates();
        }
    });

    // Re-query Firestore when date range inputs change
    document.addEventListener("change", (e) => {
        if (e.target?.id === "filter-history-start-date" || e.target?.id === "filter-history-end-date") {
            loadSelectedDates();
        }
    });

    // Instant in-memory filtering for text inputs
    document.addEventListener("input", (e) => {
        if (["filter-history-student", "filter-history-teacher", "filter-history-room"].includes(e.target?.id)) {
            applyFilters();
        }
    });
}