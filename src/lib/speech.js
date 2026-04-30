"use client";

/**
 * Web Speech API wrapper for medication voice reminders.
 *
 * Why a wrapper:
 * - SpeechSynthesis is sync but voices load async — we need a ready check
 * - Need to choose Bangla voice when text contains Bangla, English otherwise
 * - Need cancel-then-speak so rapid clicks don't queue up reminders
 */

let _voicesCache = null;


export function isSpeechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}


/** Block until voices are loaded (some browsers populate voices async). */
function loadVoices() {
  if (!isSpeechSupported()) return Promise.resolve([]);
  if (_voicesCache) return Promise.resolve(_voicesCache);

  return new Promise((resolve) => {
    const v = window.speechSynthesis.getVoices();
    if (v && v.length > 0) {
      _voicesCache = v;
      return resolve(v);
    }
    // Voices not loaded yet — listen once, with a 1s safety timeout.
    const handler = () => {
      _voicesCache = window.speechSynthesis.getVoices();
      window.speechSynthesis.removeEventListener("voiceschanged", handler);
      resolve(_voicesCache || []);
    };
    window.speechSynthesis.addEventListener("voiceschanged", handler);
    setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", handler);
      resolve(window.speechSynthesis.getVoices() || []);
    }, 1000);
  });
}


/** Heuristic: text contains Bangla codepoints → pick a Bangla voice. */
function pickVoice(voices, text) {
  const isBangla = /[\u0980-\u09FF]/.test(text);
  const lang = isBangla ? "bn" : "en";
  const exact   = voices.find((v) => v.lang?.toLowerCase().startsWith(lang + "-"));
  const partial = voices.find((v) => v.lang?.toLowerCase().startsWith(lang));
  return exact || partial || voices[0] || null;
}


/** Cancel anything currently speaking. */
export function stopSpeaking() {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}


/**
 * Speak the given text. Returns a Promise that resolves when done,
 * rejects if canceled or unsupported.
 */
export async function speak(text, { rate = 0.95, pitch = 1.0 } = {}) {
  if (!isSpeechSupported()) {
    throw new Error("Speech synthesis not supported in this browser");
  }
  if (!text || !text.trim()) return;

  const voices = await loadVoices();
  const voice  = pickVoice(voices, text);

  return new Promise((resolve, reject) => {
    // Always cancel current speech first — avoids stacking utterances.
    window.speechSynthesis.cancel();

    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = pitch;
    u.onend   = () => resolve();
    u.onerror = (e) => reject(new Error(e.error || "Speech failed"));

    window.speechSynthesis.speak(u);
  });
}


/** Build a reminder script for a routine. Returns Bangla or English based on title. */
export function buildReminderScript(routine, opts = {}) {
  const { lang = "auto" } = opts;
  const t = routine.title || "your medication";
  const time = routine.scheduled_at || "";

  const useBangla =
    lang === "bn" || (lang === "auto" && /[\u0980-\u09FF]/.test(t));

  if (useBangla) {
    return `সময় হয়েছে। দয়া করে এখন ${t} নিন। সময়: ${time}।`;
  }
  return `It's time. Please take your ${t} now. Scheduled at ${time}.`;
}
