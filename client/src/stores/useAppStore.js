import { create } from "zustand";

export const useAppStore = create((set) => ({
  toast: null,
  showToast: (message) => {
    set({ toast: { message, at: Date.now() } });
    setTimeout(() => set((s) => (Date.now() - (s.toast?.at || 0) >= 2600 ? { toast: null } : s)), 2700);
  },
  theme: localStorage.getItem("vos-theme") || "light",
  setTheme: (theme) => {
    localStorage.setItem("vos-theme", theme);
    set({ theme });
  },
}));
