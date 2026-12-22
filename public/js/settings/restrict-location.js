// =====================================================================
// ⚙️ LOCATION CAPACITY & TIMER DISPLAY (READ-ONLY FROM settings.js)
// FILE: public/js/settings/restrict-location.js
// =====================================================================
// ZERO FIRESTORE READS: Reads live capacities, check-in modes, and
// waitlist timers directly from public/settings.js.
// =====================================================================
import { PASS_SETTINGS, isComplexPass } from "../../settings.js";

const DISPLAY_CATEGORIES = [
    {
        label: "Restroom",
        icon: "🚻",
        options: [
            "Junior High Hall Girls Restroom",
            "Junior High Hall Boys Restroom",
            "Gym Lobby Girls Restroom",
            "Gym Lobby Boys Restroom",
            "Office Lobby Girls Restroom",
            "Office Lobby Boys Restroom",
            "Auditorium Girls Restroom",
            "Auditorium Boys Restroom"
        ]
    },
    {
        label: "Drink",
        icon: "💧",
        options: [
            "Junior High Hall Drinking Fountain",
            "Guidance Hall Drinking Fountain",
            "Gym Lobby Drinking Fountain",
            "Band-Gym Drinking Fountain",
            "Office Lobby Drinking Fountain",
            "Drinking Fountain by Room 108",
            "Auditorium Lobby Drinking Fountain"
        ]
    },
    { label: "Locker", icon: "🎒", options: ["Locker"] },
    { label: "Staff", icon: "👨‍🏫", options: ["All Staff Classrooms (Default)"] },
    { label: "Office", icon: "🏢", options: ["All Office Staff (Default)"] },
    { label: "Guidance (Mauss)", icon: "🧭", options: ["Guidance (Mauss)"] },
    { label: "Nurse", icon: "🩺", options: ["Nurse"] },
    { label: "Library", icon: "📚", options: ["Library"] },
    { label: "Elementary", icon: "🏫", options: ["Elementary"] },
    { label: "Tardy", icon: "⏰", options: ["Tardy"], underConstruction: true }
];

// Escapes text for safe HTML rendering
const esc = (v) => String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Resolves effective capacity and badge styling for a single room
function getRoomLimitBadge(categoryLabel, roomName, underConstruction = false) {
    if (underConstruction) {
        return `<span style="padding: 4px 10px; border-radius: 999px; font-size: 0.8rem; font-weight: 700; background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1;">🚧 Under Construction</span>`;
    }

    const overrides = PASS_SETTINGS.ROOM_CAPACITIES_OVERRIDE || {};
    const hasOverride = Object.prototype.hasOwnProperty.call(overrides, roomName);
    const isComplex = isComplexPass(categoryLabel, roomName);
    const stageTag = isComplex ? "4-Stage" : "2-Stage";
    const capacity = hasOverride
        ? overrides[roomName]
        : (isComplex ? PASS_SETTINGS.complexPassCapacity : PASS_SETTINGS.simplePassCapacity);

    if (capacity === 0) {
        return `<span style="padding: 4px 10px; border-radius: 999px; font-size: 0.8rem; font-weight: 700; background: #ffebee; color: #c62828; border: 1px solid #ef9a9a;">🚫 Closed (0)</span>`;
    }

    if (hasOverride) {
        return `<span style="padding: 4px 10px; border-radius: 999px; font-size: 0.8rem; font-weight: 700; background: #fff8e1; color: #e65100; border: 1px solid #ffcc80;">⚡ Custom Limit: ${esc(capacity)} (${stageTag})</span>`;
    }

    const bg = isComplex ? "#e3f2fd" : "#e8f5e9";
    const color = isComplex ? "#1565c0" : "#2e7d32";
    const border = isComplex ? "#90caf9" : "#a5d6a7";
    return `<span style="padding: 4px 10px; border-radius: 999px; font-size: 0.8rem; font-weight: 700; background: ${bg}; color: ${color}; border: 1px solid ${border};">Limit: ${esc(capacity)} (${stageTag})</span>`;
}

// Renders a compact read-only summary of all PASS_SETTINGS limits and timers
export function renderLocationLimitsUI(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return console.error(`Container #${containerId} not found.`);

    const overrides = PASS_SETTINGS.ROOM_CAPACITIES_OVERRIDE || {};
    const knownRooms = new Set(DISPLAY_CATEGORIES.flatMap((c) => c.options));
    const extraOverrides = Object.entries(overrides).filter(([room]) => !knownRooms.has(room));

    const extraOverridesHTML = extraOverrides.length > 0
        ? `
            <div style="margin-bottom: 14px; padding: 10px 12px; background: #fff8e1; border: 1px solid #ffcc80; border-radius: 6px; font-size: 0.85rem;">
                <strong style="color: #e65100;">⚡ Additional Custom Room Overrides:</strong>
                <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px;">
                    ${extraOverrides.map(([room, limit]) => `
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="color: #333; font-weight: 500;">${esc(room)}</span>
                            ${getRoomLimitBadge(null, room, false)}
                        </div>
                    `).join("")}
                </div>
            </div>
        `
        : "";

    container.innerHTML = `
        <div style="margin-bottom: 25px; padding: 16px; background: #f9f9f9; border: 1px solid #ddd; border-radius: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 1.1rem; color: #1976d2;">📍 Room Capacity Limits & Timers</h3>
                <span style="font-size: 0.78rem; font-weight: 700; padding: 3px 8px; border-radius: 999px; background: #e8f5e9; color: #2e7d32; border: 1px solid #a5d6a7;">
                    ⚡ Zero-Read Mode (settings.js)
                </span>
            </div>

            <!-- Admin Contact Notice -->
            <div style="background: #e3f2fd; border-left: 4px solid #1976d2; padding: 10px 12px; border-radius: 4px; margin-bottom: 14px; font-size: 0.88rem; color: #0d47a1; line-height: 1.45;">
                <strong>ℹ️ Read-Only Configuration:</strong> Room capacities, check-in modes, and waitlist timers are managed directly in the app configuration to eliminate unnecessary database reads.
                <strong>Please contact Mr. Orr</strong> whenever a room needs to be closed or a limit/timer needs to be changed.
            </div>

            <!-- Global Rules & Timers Grid -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; margin-bottom: 16px;">
                <div style="background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px;">
                    <div style="font-size: 0.75rem; color: #64748b; font-weight: 700; text-transform: uppercase;">2-Stage Defaults</div>
                    <div style="font-size: 0.95rem; font-weight: 700; color: #1e293b; margin-top: 4px;">
                        Limit: ${esc(PASS_SETTINGS.simplePassCapacity)} • Sweep: ${esc(PASS_SETTINGS.simplePassTimeoutMinutes)}m
                    </div>
                </div>
                <div style="background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px;">
                    <div style="font-size: 0.75rem; color: #64748b; font-weight: 700; text-transform: uppercase;">4-Stage Defaults</div>
                    <div style="font-size: 0.95rem; font-weight: 700; color: #1e293b; margin-top: 4px;">
                        Limit: ${esc(PASS_SETTINGS.complexPassCapacity)} • Sweep: ${esc(PASS_SETTINGS.complexPassTimeoutMinutes)}m
                    </div>
                </div>
                <div style="background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px;">
                    <div style="font-size: 0.75rem; color: #64748b; font-weight: 700; text-transform: uppercase;">Waitlist Rules</div>
                    <div style="font-size: 0.95rem; font-weight: 700; color: #1e293b; margin-top: 4px;">
                        Swap: ${esc(PASS_SETTINGS.waitlistClaimTimeoutSeconds)}s • Clear: ${esc(PASS_SETTINGS.waitlistAutoClearMinutes)}m
                    </div>
                </div>
                <div style="background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px;">
                    <div style="font-size: 0.75rem; color: #64748b; font-weight: 700; text-transform: uppercase;">Office Check-In Alert</div>
                    <div style="font-size: 0.9rem; font-weight: 700; color: #1e293b; margin-top: 4px;">
                        ${esc((PASS_SETTINGS.officeCheckInDestinations || []).join(", ") || "None")}
                    </div>
                </div>
            </div>

            ${extraOverridesHTML}

            <div id="settings-accordion-container" style="display: flex; flex-direction: column; gap: 8px;"></div>
        </div>
    `;

    const accordionContainer = document.getElementById("settings-accordion-container");

    DISPLAY_CATEGORIES.forEach((cat) => {
        const catBlock = document.createElement("div");
        catBlock.style.cssText = "border: 1px solid #d1d5db; border-radius: 8px; overflow: hidden; background: #fff;";

        const isComplex = isComplexPass(cat.label);
        const defaultCap = isComplex ? PASS_SETTINGS.complexPassCapacity : PASS_SETTINGS.simplePassCapacity;
        const summaryLabel = cat.underConstruction
            ? "Under Construction"
            : `Default: ${defaultCap} (${isComplex ? "4-Stage" : "2-Stage"})`;

        const headerBtn = document.createElement("button");
        headerBtn.type = "button";
        headerBtn.style.cssText = "width: 100%; padding: 11px 12px; background: #fff; border: none; text-align: left; font-size: 0.95rem; font-weight: 700; cursor: pointer; display: flex; justify-content: space-between; align-items: center;";
        headerBtn.innerHTML = `
            <span>${cat.icon} ${esc(cat.label)}</span>
            <span style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 0.8rem; font-weight: 600; color: #64748b;">${esc(summaryLabel)}</span>
                <span class="accordion-arrow">🔽</span>
            </span>
        `;

        const optionsDiv = document.createElement("div");
        optionsDiv.style.cssText = "display: none; padding: 10px 12px; background: #fafafa; border-top: 1px solid #eee; flex-direction: column; gap: 8px;";

        optionsDiv.innerHTML = cat.options.map((roomName) => `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                <span style="font-size: 0.9rem; color: #333; font-weight: 500;">${esc(roomName)}</span>
                ${getRoomLimitBadge(cat.label, roomName, cat.underConstruction)}
            </div>
        `).join("");

        headerBtn.addEventListener("click", () => {
            const isClosed = optionsDiv.style.display === "none";
            optionsDiv.style.display = isClosed ? "flex" : "none";
            const arrow = headerBtn.querySelector(".accordion-arrow");
            if (arrow) arrow.textContent = isClosed ? "🔼" : "🔽";
        });

        catBlock.appendChild(headerBtn);
        catBlock.appendChild(optionsDiv);
        accordionContainer.appendChild(catBlock);
    });
}