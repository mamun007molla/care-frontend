"use client";

/**
 * Web Notification API wrapper.
 *
 * Browser notifications need explicit user permission. Once granted, we can
 * pop a system notification even if the browser tab is in the background.
 *
 * Permission states: "default" (not asked), "granted", "denied"
 *
 * We persist the user's "we already asked" state in localStorage so we don't
 * spam the prompt on every page load.
 */

const ASKED_KEY = "careai_notif_asked";


export function isNotificationSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}


export function getPermission() {
  if (!isNotificationSupported()) return "unsupported";
  return Notification.permission; // "default" | "granted" | "denied"
}


/**
 * Request permission. Returns the resulting state.
 * Safe to call multiple times — browser handles the "asked once" rule.
 */
export async function requestPermission() {
  if (!isNotificationSupported()) return "unsupported";
  if (Notification.permission === "granted")  return "granted";
  if (Notification.permission === "denied")   return "denied";

  try {
    const result = await Notification.requestPermission();
    if (typeof window !== "undefined") {
      localStorage.setItem(ASKED_KEY, "1");
    }
    return result;
  } catch {
    return "denied";
  }
}


/** Has the user been asked before? (avoids prompt on every reload) */
export function wasAskedBefore() {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(ASKED_KEY) === "1";
}


/**
 * Show a desktop notification. No-op if permission not granted.
 *
 * `onClick` fires when the user clicks the notification — useful for
 * navigating to the relevant page in the app.
 */
export function showBrowserNotification(title, { body, tag, onClick } = {}) {
  if (!isNotificationSupported()) return null;
  if (Notification.permission !== "granted") return null;

  try {
    const n = new Notification(title, {
      body: body || "",
      icon: "/favicon.ico",
      tag,             // tag deduplicates — same tag replaces existing
      requireInteraction: false,
    });
    if (onClick) {
      n.onclick = (e) => {
        e.preventDefault();
        window.focus();
        onClick();
        n.close();
      };
    }
    // Auto-close after 8s (some browsers ignore this and use their own timing)
    setTimeout(() => { try { n.close(); } catch {} }, 8000);
    return n;
  } catch (e) {
    console.warn("Browser notification failed:", e);
    return null;
  }
}
