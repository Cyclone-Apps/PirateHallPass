// =====================================================================
// 🔍 UNIVERSAL STUDENT AUTOCOMPLETE WIDGET
// FILE: public/js/modules/ui-widgets/widget-autocomplete.js
// =====================================================================
// Attaches a live-filtering student dropdown to any text input across
// Teacher and Admin modals (proxy passes, retro passes, restrictions).
// =====================================================================

/**
 * Attaches a dynamic student autocomplete dropdown to an input field.
 */
export function setupStudentAutocomplete(
    inputElement,
    dropdownElement,
    studentList,
    onSelectCallback = null,
    displayEmailElement = null,
    hiddenEmailElement = null
) {
    if (!inputElement || !dropdownElement) return;

    dropdownElement.addEventListener("click", (evt) => evt.stopPropagation());

    inputElement.addEventListener("click", (evt) => {
        evt.stopPropagation();
        renderList(inputElement.value);
    });

    inputElement.addEventListener("focus", () => renderList(inputElement.value));

    inputElement.addEventListener("input", () => {
        renderList(inputElement.value);
        if (hiddenEmailElement) hiddenEmailElement.value = "";
        if (displayEmailElement) {
            displayEmailElement.innerText = "Select a student from the list";
            displayEmailElement.style.color = "#666";
        }
    });

    document.addEventListener("click", (evt) => {
        if (evt.target !== inputElement && !dropdownElement.contains(evt.target)) {
            dropdownElement.classList.add("hidden");
        }
    });

    function renderList(searchTerm) {
        dropdownElement.innerHTML = "";
        const term = (searchTerm || "").toLowerCase();

        const filtered = studentList.filter((s) =>
            (s.displayName || "").toLowerCase().includes(term)
            || (s.email || "").toLowerCase().includes(term)
        );

        if (filtered.length === 0) {
            dropdownElement.innerHTML = `<div style="padding: 10px; color: #888; font-style: italic;">No students found...</div>`;
            dropdownElement.classList.remove("hidden");
            return;
        }

        filtered.forEach((student) => {
            const div = document.createElement("div");
            div.style.padding = "10px";
            div.style.cursor = "pointer";
            div.style.borderBottom = "1px solid #eee";
            div.innerHTML = `<strong>${student.displayName || "Unknown"}</strong> <span style="font-size: 0.85rem; color: #888; margin-left: 5px;">(${student.email || "No Email"})</span>`;

            div.addEventListener("click", (evt) => {
                evt.stopPropagation();
                inputElement.value = student.displayName || "";
                if (hiddenEmailElement) hiddenEmailElement.value = student.email || "";
                if (displayEmailElement) {
                    displayEmailElement.innerText = student.email || "No Email";
                    displayEmailElement.style.color = "#000";
                }
                dropdownElement.classList.add("hidden");

                if (onSelectCallback) onSelectCallback(student);
            });

            div.addEventListener("mouseover", () => { div.style.background = "#f0f8ff"; });
            div.addEventListener("mouseout", () => { div.style.background = "transparent"; });

            dropdownElement.appendChild(div);
        });

        dropdownElement.classList.remove("hidden");
    }
}