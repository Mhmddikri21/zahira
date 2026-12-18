import React, { useEffect, useState } from "react";
import { deleteBody, getBody, saveBody } from "../database/db.js";
import { Button, Card, Field, Slider, inputClass } from "../components/ui.jsx";
import { processImageFile, transformBodyImage } from "../utils/image.js";
import { useAppStore } from "../stores/useAppStore.js";

export default function BodyPage() {
  const showToast = useAppStore((s) => s.showToast);
  const [original, setOriginal] = useState(null);
  const [preview, setPreview] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [busy, setBusy] = useState(false);
  const [bgMode, setBgMode] = useState("none");
  const [bgStrength, setBgStrength] = useState(55);
  const [progress, setProgress] = useState("");
  const [transparent, setTransparent] = useState(false);

  useEffect(() => {
    getBody().then((body) => {
      if (body) {
        setOriginal(body.original || body.image);
        setPreview(body.image);
      }
    });
  }, []);

  useEffect(() => {
    if (!original) return;
    let cancelled = false;
    transformBodyImage(original, { zoom, offsetX, offsetY, rotation, transparent })
      .then((img) => { if (!cancelled) setPreview(img); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [original, zoom, offsetX, offsetY, rotation, transparent]);

  async function onUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const image = await processImageFile(file, {
        maxSize: 1400,
        removeBgMode: bgMode,
        bgStrength,
        onProgress: setProgress,
      });
      setTransparent(bgMode !== "none");
      setOriginal(image);
      setZoom(1); setOffsetX(0); setOffsetY(0); setRotation(0);
      showToast(bgMode === "none" ? "Foto tubuh dimuat apa adanya. Atur posisinya lalu simpan." : "Foto tubuh dimuat, background-nya sudah dihapus.");
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function onSave() {
    if (!preview) return;
    await saveBody({ image: preview, original });
    showToast("Foto tubuh utama tersimpan.");
  }

  async function onDelete() {
    if (!confirm("Hapus foto tubuh utama?")) return;
    await deleteBody();
    setOriginal(null);
    setPreview(null);
    showToast("Foto tubuh dihapus.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-extrabold">My Body</h1>
        <p className="mt-2 max-w-2xl text-soft">
          Upload foto full-body berdiri menghadap kamera, tubuh terlihat utuh dari kepala sampai kaki.
          Proporsi foto asli dipertahankan, kamu yang mengatur crop, zoom, posisi, dan rotasinya.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <Card className="overflow-hidden">
          {preview ? (
            <div className={transparent ? "checker relative" : "relative bg-paper"}>
              <img src={preview} alt="Preview foto tubuh" className="aspect-[2/3] w-full object-contain" />
              <div className="pointer-events-none absolute inset-4 rounded-2xl border border-dashed border-ink/30" />
            </div>
          ) : (
            <div className="flex aspect-[2/3] flex-col items-center justify-center gap-3 bg-paper p-8 text-center">
              <div className="text-5xl">🧍</div>
              <p className="text-sm text-soft">Belum ada foto. JPG, PNG, atau WEBP, maksimal 10 MB.</p>
            </div>
          )}
        </Card>

        <Card className="space-y-5 p-6">
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex cursor-pointer items-center justify-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-black">
              {busy ? "Memproses..." : original ? "Ganti foto" : "Upload foto tubuh"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onUpload} disabled={busy} />
            </label>
            {original && <Button variant="danger" onClick={onDelete}>Hapus foto</Button>}
          </div>

          <Field label="Background foto">
            <select className={inputClass} value={bgMode} onChange={(e) => setBgMode(e.target.value)}>
              <option value="none">Tidak dihapus, foto dipakai apa adanya</option>
              <option value="mediapipe">Dihapus otomatis, khusus foto orang</option>
              <option value="imgly">Dihapus otomatis, pakaian dan objek</option>
              <option value="plain">Dihapus, background polos satu warna</option>
            </select>
          </Field>
          <p className="text-sm text-soft">
            {bgMode === "none" && "Foto badan tidak perlu transparan. Background aslinya tetap dipakai, pakaian ditempel di atasnya."}
            {bgMode === "mediapipe" && "Buat foto orang dengan background ramai, misalnya di stadion atau jalan. Hasilnya badan saja, sisanya transparan."}
            {bgMode === "imgly" && "Buat foto pakaian atau objek, bukan buat foto orang full-body. Pertama kali dipakai perlu download sekitar 30 MB."}
            {bgMode === "plain" && "Hanya buat background satu warna, misalnya dinding putih. Background ramai tidak akan bersih dengan pilihan ini."}
            {" "}Pilihan ini berlaku saat upload berikutnya.
          </p>
          {progress && <p className="rounded-2xl bg-paper p-3 text-sm font-semibold">{progress}</p>}
          {bgMode === "plain" && (
            <Slider label="Kekuatan penghapusan" value={bgStrength} min={10} max={100} unit="%"
              onChange={setBgStrength} />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Slider label="Zoom / crop" value={Math.round(zoom * 100)} min={60} max={220} unit="%"
              onChange={(v) => setZoom(v / 100)} />
            <Slider label="Rotasi" value={rotation} min={-30} max={30} unit="°" onChange={setRotation} />
            <Slider label="Geser horizontal" value={offsetX} min={-300} max={300} unit="px" onChange={setOffsetX} />
            <Slider label="Geser vertikal" value={offsetY} min={-400} max={400} unit="px" onChange={setOffsetY} />
          </div>

          <div className="rounded-2xl bg-paper p-4 text-sm text-soft">
            Panduan foto yang bagus: berdiri tegak menghadap kamera, jarak cukup jauh sampai sepatu terlihat,
            cahaya merata, background polos kalau bisa. Pakaian di studio nanti kamu pasang manual,
            jadi foto yang posenya lurus paling gampang dipasangi.
          </div>

          <Button onClick={onSave} disabled={!preview} className="w-full py-3">
            Simpan sebagai foto tubuh utama
          </Button>
        </Card>
      </div>
    </div>
  );
}
