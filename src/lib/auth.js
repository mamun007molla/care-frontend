"use client";
import { create } from "zustand";

const STORAGE_KEY_TOKEN = "careai_token";
const STORAGE_KEY_USER  = "careai_user";

const useAuthStore = create((set) => ({
  user:  null,
  token: null,
  hydrated: false,

  setAuth: (user, token) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY_TOKEN, token);
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    }
    set({ user, token });
  },

  logout: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY_TOKEN);
      localStorage.removeItem(STORAGE_KEY_USER);
    }
    set({ user: null, token: null });
  },

  /** Call once on app mount to rehydrate from localStorage. */
  hydrate: () => {
    if (typeof window === "undefined") return;
    const token = localStorage.getItem(STORAGE_KEY_TOKEN);
    const raw   = localStorage.getItem(STORAGE_KEY_USER);
    if (token && raw) {
      try { set({ user: JSON.parse(raw), token, hydrated: true }); return; }
      catch { /* fall through */ }
    }
    set({ hydrated: true });
  },
}));

export default useAuthStore;
