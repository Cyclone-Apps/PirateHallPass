// =====================================================================
// ⏳ WAITING / LOADING UI LOGIC
// FILE: public/js/ui/ui-waiting.js
// =====================================================================

let loadingTimeout = null;

/**
 * Triggers the loading overlay, but waits for a delay first.
 * @param {string} message - The text to display under the GIF
 * @param {number} delayMs - How long to wait before showing (default 1500ms)
 */
// 🌟 UPDATED: Changed default message to something generic, though the Hub will usually override it.
export function showLoading(message = "Loading...", delayMs = 1500) {
    // 1. Clear any existing timer just to be safe
    if (loadingTimeout) {
        clearTimeout(loadingTimeout);
    }

    const overlay = document.getElementById("loading-overlay");
    if (!overlay) {
        console.warn("Loading overlay HTML not found on page.");
        return;
    }

    // 2. Update the message text immediately
    const textElement = overlay.querySelector("h2");
    if (textElement) {
        textElement.innerText = message;
    }

    // 3. Start the countdown. If hideLoading() isn't called before 
    //    delayMs runs out, the overlay will appear.
    loadingTimeout = setTimeout(() => {
        overlay.classList.remove("hidden");
    }, delayMs);
}

/**
 * Immediately hides the loading overlay and cancels any pending timers.
 */
export function hideLoading() {
    // 1. Cancel the timer! If the database call took less than 1.5 seconds, 
    //    this stops the GIF from ever flashing on the screen.
    if (loadingTimeout) {
        clearTimeout(loadingTimeout);
        loadingTimeout = null;
    }

    // 2. Hide the overlay if it's currently visible
    const overlay = document.getElementById("loading-overlay");
    if (overlay) {
        overlay.classList.add("hidden");
    }
}