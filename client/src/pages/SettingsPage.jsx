import React, { useState } from "react";
import axios from "axios";
import { db } from "../database/db.js";
import { Button, Card } from "../components/ui.jsx";
import { downloadJson } from "../utils/image.js";
import { useAppStore } from "../stores/useAppStore.js";

export default function SettingsPage() {
  const showToast = useAppStore((s) => s.showToast);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const [serverStatus, setServerStatus] = useState("Belum dicek");

  async function exportBackup() {
    const [body, clothes, outfits] = await Promise.all([
      db.body.toArray(), db.clothes.toArray(), db.outfits.toArray(),
    ]);
    downloadJson(
      { app: "virtual-outfit-studio", version: 1, exportedAt: new Date().toISOString(), body, clothes, outfits },
      "virtual-outfit-studio-backup.json"
    );
    showToast("Backup JSON terdownload, termasuk gambar-gambarnya.");
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== "virtual-outfit-studio") throw new Error("File ini bukan backup Virtual Outfit Studio.");
      if (!confirm("Import akan mengganti data sekarang. Lanjutkan?")) return;
      await db.transaction("rw", db.body, db.clothes, db.outfits, async () => {
        await db.body.clear(); await db.clothes.clear(); await db.outfits.clear();
        if (data.body?.length) await db.body.bulkPut(data.body);
        if (data.clothes?.length) await db.clothes.bulkPut(data.clothes);
        if (data.outfits?.length) await db.outfits.bulkPut(data.outfits);
      });
      showToast("Backup berhasil direstore.");
    } catch (err) {
      showToast(err.message || "Import gagal, file tidak valid.");
    }
  }

  async function checkServer() {
    setServerStatus("Mengecek...");
    try {
      const res = await axios.get("/api/health", { timeout: 4000 });
      setServerStatus(`Server jalan: ${res.data.service} v${res.data.version}`);
    } catch {
      setServerStatus("Server Express tidak terjangkau.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-extrabold">Settings</h1>
        <p className="mt-2 text-soft">Preferensi, backup, dan status server.</p>
      </div>

      <Card className="space-y-4 p-6">
        <h2 className="font-display text-lg font-bold">Backup dan restore</h2>
        <p className="text-sm text-soft">
          Export backup secara berkala supaya foto dan outfit kamu punya cadangan.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={exportBackup}>Export backup JSON</Button>
          <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold transition hover:border-ink">
            Import backup
            <input type="file" accept="application/json" className="hidden" onChange={importBackup} />
          </label>
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="font-display text-lg font-bold">Preferensi</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold">Tema</span>
          {["light", "dark"].map((value) => (
            <Button key={value} variant={theme === value ? "dark" : "ghost"} onClick={() => setTheme(value)}>
              {value === "light" ? "Terang" : "Gelap"}
            </Button>
          ))}
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="font-display text-lg font-bold">Server image processing</h2>
        <p className="text-sm text-soft">
          Backend Express plus Sharp tersedia untuk resize dan trim gambar lewat API.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" onClick={checkServer}>Cek status server</Button>
          <span className="text-sm text-soft">{serverStatus}</span>
        </div>
      </Card>

      <Card className="space-y-4 border-red-200 p-6">
        <h2 className="font-display text-lg font-bold text-red-600">Zona berbahaya</h2>
        <p className="text-sm text-soft">Menghapus seluruh foto tubuh, wardrobe, dan outfit.</p>
        <Button variant="danger" onClick={async () => {
          if (!confirm("Hapus SEMUA data? Tindakan ini tidak bisa dibatalkan.")) return;
          await Promise.all([db.body.clear(), db.clothes.clear(), db.outfits.clear()]);
          showToast("Semua data dihapus.");
        }}>Hapus semua data</Button>
      </Card>
    </div>
  );
}
