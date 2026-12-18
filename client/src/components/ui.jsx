import React from "react";

export function Button({ variant = "dark", className = "", ...props }) {
  const styles = {
    dark: "bg-ink text-white hover:bg-black",
    accent: "bg-accent text-ink hover:brightness-105",
    ghost: "bg-white border border-line text-ink hover:border-ink",
    danger: "bg-white border border-red-200 text-red-600 hover:bg-red-50",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ className = "", children }) {
  return <div className={`rounded-3xl border border-line bg-white shadow-[0_10px_35px_rgba(23,23,23,0.05)] ${className}`}>{children}</div>;
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-soft">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none transition focus:border-ink";

export function EmptyState({ title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-white px-6 py-14 text-center">
      <div className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-paper text-2xl">👗</div>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-soft">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-line text-lg hover:border-ink" aria-label="Tutup">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, unit = "", onChange }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-soft">
        {label}
        <span className="text-ink normal-case tracking-normal">{value}{unit}</span>
      </span>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
