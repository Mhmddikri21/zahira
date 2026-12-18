import React from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard.jsx";
import BodyPage from "./pages/BodyPage.jsx";
import WardrobePage from "./pages/WardrobePage.jsx";
import StudioPage from "./pages/StudioPage.jsx";
import OutfitsPage from "./pages/OutfitsPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import { useAppStore } from "./stores/useAppStore.js";

const NAV = [
  { to: "/", label: "Dashboard", icon: "⌂" },
  { to: "/body", label: "My Body", icon: "🧍" },
  { to: "/wardrobe", label: "My Wardrobe", icon: "👕" },
  { to: "/studio", label: "Outfit Studio", icon: "✦" },
  { to: "/outfits", label: "My Outfits", icon: "👗" },
  { to: "/settings", label: "Settings", icon: "⚙" },
];

export default function App() {
  const toast = useAppStore((s) => s.toast);
  const theme = useAppStore((s) => s.theme);

  return (
    <div className={`min-h-screen ${theme === "dark" ? "bg-ink text-paper [&_.bg-white]:bg-[#222222] [&_.text-soft]:text-[#a3a3a3] [&_.border-line]:border-[#333333]" : "bg-paper text-ink"}`}>
      <div className="mx-auto flex max-w-[1500px]">
        {/* Sidebar desktop */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line px-5 py-7 lg:flex">
          <div className="mb-10">
            <img src="/logo-zahira.png" alt="Logo Zahira" className="h-24 w-24 rounded-3xl object-cover" />
            <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight text-primary">Zahira</h1>
            <p className="text-xs italic tracking-wide text-soft">style has no limits</p>
          </div>
          <nav className="space-y-1.5">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${isActive ? "bg-primary text-white shadow-lg shadow-lavender/50" : "hover:bg-white"}`}>
                <span>{item.icon}</span>{item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-7 lg:pb-12 lg:pt-9">
          {/* Header mobile */}
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <img src="/logo-zahira.png" alt="Logo Zahira" className="h-11 w-11 rounded-2xl object-cover" />
            <div>
              <p className="font-display text-lg font-extrabold leading-none text-primary">Zahira</p>
              <p className="text-[11px] italic text-soft">style has no limits</p>
            </div>
          </div>

          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/body" element={<BodyPage />} />
            <Route path="/wardrobe" element={<WardrobePage />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/outfits" element={<OutfitsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>

      {/* Navigasi bawah mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-white/95 backdrop-blur lg:hidden">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === "/"}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold ${isActive ? "text-ink" : "text-soft"}`}>
            <span className="text-base leading-none">{item.icon}</span>
            {item.label.replace("My ", "").replace("Outfit ", "")}
          </NavLink>
        ))}
      </nav>

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-2xl lg:bottom-8">
          {toast.message}
        </div>
      )}
    </div>
  );
}
