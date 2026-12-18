import React, { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, db } from "../database/db.js";
import { Button, Card, EmptyState, Field, Modal, Slider, inputClass } from "../components/ui.jsx";
import { formatDate, loadImage, processImageFile } from "../utils/image.js";
import { useAppStore } from "../stores/useAppStore.js";

function EraserEditor({ item, onClose, onSaved }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const history = useRef([]);
  const [brush, setBrush] = useState(36);
  const [opacity, setOpacity] = useState(100);

  useEffect(() => {
    loadImage(item.image).then((img) => {
      const canvas = canvasRef.current;
      const scale = Math.min(1, 760 / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    });
  }, [item]);

  function point(event) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * canvas.width,
      y: (event.clientY - rect.top) / rect.height * canvas.height,
    };
  }

  function erase(event) {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { x, y } = point(event);
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, brush / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  async function save() {
    const canvas = canvasRef.current;
    if (opacity < 100) {
      const out = document.createElement("canvas");
      out.width = canvas.width; out.height = canvas.height;
      const ctx = out.getContext("2d");
      ctx.globalAlpha = opacity / 100;
      ctx.drawImage(canvas, 0, 0);
      await db.clothes.update(item.id, { image: out.toDataURL("image/png") });
    } else {
      await db.clothes.update(item.id, { image: canvas.toDataURL("image/png") });
    }
    onSaved();
    onClose();
  }

  return (
    <Modal title={`Bersihkan background: ${item.name}`} onClose={onClose} wide>
      <p className="mb-4 text-sm text-soft">
        Sapu brush eraser di bagian background yang masih tersisa. Ini penghapusan manual,
        jadi kamu yang menentukan batas bajunya.
      </p>
      <div className="checker overflow-hidden rounded-2xl border border-line">
        <canvas
          ref={canvasRef}
          className="mx-auto block max-h-[55vh] w-auto max-w-full touch-none"
          onPointerDown={(e) => {
            history.current.push(canvasRef.current.toDataURL());
            drawing.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            erase(e);
          }}
          onPointerMove={(e) => { if (drawing.current) erase(e); }}
          onPointerUp={() => { drawing.current = false; }}
        />
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Slider label="Ukuran brush" value={brush} min={8} max={120} unit="px" onChange={setBrush} />
        <Slider label="Transparansi hasil" value={opacity} min={20} max={100} unit="%" onChange={setOpacity} />
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="ghost" onClick={async () => {
          const last = history.current.pop();
          if (!last) return;
          const img = await loadImage(last);
          const canvas = canvasRef.current;
          const ctx = canvas.getContext("2d");
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
        }}>Undo sapuan</Button>
        <Button onClick={save}>Simpan PNG transparan</Button>
      </div>
    </Modal>
  );
}

export default function WardrobePage() {
  const showToast = useAppStore((s) => s.showToast);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Semua");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState("grid");
  const [editing, setEditing] = useState(null);
  const [erasing, setErasing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [form, setForm] = useState({
    name: "", category: "Tops", subcategory: "T-shirt", color: "", description: "",
    bgMode: "imgly", bgStrength: 55,
  });

  async function reload() {
    setItems(await db.clothes.orderBy("createdAt").reverse().toArray());
  }
  useEffect(() => { reload(); }, []);

  const visible = useMemo(() => {
    let list = items.filter((item) =>
      (filter === "Semua" || item.category === filter) &&
      `${item.name} ${item.subcategory} ${item.color}`.toLowerCase().includes(search.toLowerCase()));
    if (sort === "oldest") list = [...list].reverse();
    if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [items, search, filter, sort]);

  async function onUpload(event) {
    const files = [...(event.target.files || [])];
    event.target.value = "";
    if (!files.length) return;
    setBusy(true);
    let added = 0;
    for (const file of files) {
      try {
        const image = await processImageFile(file, {
          maxSize: 1000,
          removeBgMode: form.bgMode,
          bgStrength: form.bgStrength,
          onProgress: setProgress,
        });
        await db.clothes.add({
          name: form.name.trim() || file.name.replace(/\.[^.]+$/, ""),
          category: form.category,
          subcategory: form.subcategory,
          color: form.color.trim(),
          description: form.description.trim(),
          image,
          createdAt: Date.now(),
        });
        added++;
      } catch (err) {
        showToast(`${file.name}: ${err.message}`);
      }
    }
    setBusy(false);
    setProgress("");
    await reload();
    if (added) showToast(`${added} pakaian masuk wardrobe.`);
  }

  async function saveEdit() {
    await db.clothes.update(editing.id, {
      name: editing.name, category: editing.category, subcategory: editing.subcategory,
      color: editing.color, description: editing.description,
    });
    setEditing(null);
    await reload();
    showToast("Pakaian diperbarui.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-extrabold">My Wardrobe</h1>
        <p className="mt-2 text-soft">Koleksi pakaian pribadi kamu.</p>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 font-display text-lg font-bold">Add Clothing</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Nama pakaian">
            <input className={inputClass} value={form.name} placeholder="Kosongkan untuk pakai nama file"
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Kategori">
            <select className={inputClass} value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value, subcategory: CATEGORIES[e.target.value][0] })}>
              {Object.keys(CATEGORIES).map((cat) => <option key={cat}>{cat}</option>)}
            </select>
          </Field>
          <Field label="Subkategori">
            <select className={inputClass} value={form.subcategory}
              onChange={(e) => setForm({ ...form, subcategory: e.target.value })}>
              {CATEGORIES[form.category].map((sub) => <option key={sub}>{sub}</option>)}
            </select>
          </Field>
          <Field label="Warna">
            <input className={inputClass} value={form.color} placeholder="Hitam, putih, navy..."
              onChange={(e) => setForm({ ...form, color: e.target.value })} />
          </Field>
          <Field label="Deskripsi">
            <input className={inputClass} value={form.description} placeholder="Opsional"
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div className="space-y-3">
            <Field label="Background foto pakaian">
              <select className={inputClass} value={form.bgMode}
                onChange={(e) => setForm({ ...form, bgMode: e.target.value })}>
                <option value="imgly">Dihapus otomatis, pakaian dan objek</option>
                <option value="plain">Dihapus, background polos satu warna</option>
                <option value="none">Tidak dihapus, foto dipakai apa adanya</option>
              </select>
            </Field>
            {form.bgMode === "plain" && (
              <Slider label="Kekuatan penghapusan" value={form.bgStrength} min={10} max={100} unit="%"
                onChange={(v) => setForm({ ...form, bgStrength: v })} />
            )}
            <p className="text-sm text-soft">
              {form.bgMode === "imgly" && "Buat foto pakaian dengan background apa pun. Pertama kali dipakai perlu download sekitar 30 MB, setelah itu langsung siap dipakai."}
              {form.bgMode === "plain" && "Hanya buat background satu warna, misalnya foto produk di atas putih."}
              {form.bgMode === "none" && "Background foto tetap ikut tampil di studio."}
            </p>
            {progress && <p className="text-sm font-semibold">{progress}</p>}
          </div>
        </div>
        <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-paper px-6 py-8 text-center transition hover:border-ink">
          <span className="text-3xl">👕</span>
          <span className="mt-2 font-display font-bold">{busy ? "Memproses foto..." : "Upload foto pakaian"}</span>
          <span className="text-sm text-soft">Bisa banyak sekaligus. Foto biasa dengan background juga bisa, nanti dibersihkan.</span>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={onUpload} disabled={busy} />
        </label>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <input className={`${inputClass} max-w-xs`} placeholder="Cari pakaian..." value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {["Semua", ...Object.keys(CATEGORIES)].map((cat) => (
            <button key={cat} onClick={() => setFilter(cat)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${filter === cat ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`}>
              {cat}
            </button>
          ))}
        </div>
        <select className={`${inputClass} w-auto`} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Terbaru dulu</option>
          <option value="oldest">Terlama dulu</option>
          <option value="name">Nama A sampai Z</option>
        </select>
        <div className="ml-auto flex gap-2">
          <Button variant={view === "grid" ? "dark" : "ghost"} onClick={() => setView("grid")}>Grid</Button>
          <Button variant={view === "list" ? "dark" : "ghost"} onClick={() => setView("list")}>List</Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Wardrobe masih kosong"
          text="Upload foto kaos, celana, jaket, atau sepatu pertamamu. Background polosnya dibersihkan otomatis, sisanya bisa dirapikan pakai eraser manual." />
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="checker">
                <img src={item.image} alt={item.name} className="aspect-square w-full object-contain p-3" />
              </div>
              <div className="space-y-1 p-4">
                <p className="truncate font-display font-bold">{item.name}</p>
                <p className="text-xs text-soft">{item.category} | {item.subcategory}{item.color ? ` | ${item.color}` : ""}</p>
                <p className="text-xs text-soft">{formatDate(item.createdAt)}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => setEditing({ ...item })}>Edit</Button>
                  <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => setErasing(item)}>Eraser</Button>
                  <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={async () => {
                    if (!confirm(`Hapus ${item.name}?`)) return;
                    await db.clothes.delete(item.id);
                    reload();
                  }}>Hapus</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="divide-y divide-line">
          {visible.map((item) => (
            <div key={item.id} className="flex items-center gap-4 p-4">
              <div className="checker h-16 w-16 shrink-0 overflow-hidden rounded-2xl">
                <img src={item.image} alt={item.name} className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display font-bold">{item.name}</p>
                <p className="text-xs text-soft">{item.category} | {item.subcategory} | {formatDate(item.createdAt)}</p>
              </div>
              <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => setEditing({ ...item })}>Edit</Button>
              <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => setErasing(item)}>Eraser</Button>
              <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={async () => {
                if (!confirm(`Hapus ${item.name}?`)) return;
                await db.clothes.delete(item.id);
                reload();
              }}>Hapus</Button>
            </div>
          ))}
        </Card>
      )}

      {editing && (
        <Modal title="Edit pakaian" onClose={() => setEditing(null)}>
          <div className="space-y-4">
            <Field label="Nama">
              <input className={inputClass} value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Kategori">
                <select className={inputClass} value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value, subcategory: CATEGORIES[e.target.value][0] })}>
                  {Object.keys(CATEGORIES).map((cat) => <option key={cat}>{cat}</option>)}
                </select>
              </Field>
              <Field label="Subkategori">
                <select className={inputClass} value={editing.subcategory}
                  onChange={(e) => setEditing({ ...editing, subcategory: e.target.value })}>
                  {CATEGORIES[editing.category].map((sub) => <option key={sub}>{sub}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Warna">
              <input className={inputClass} value={editing.color || ""}
                onChange={(e) => setEditing({ ...editing, color: e.target.value })} />
            </Field>
            <Field label="Deskripsi">
              <textarea className={inputClass} rows={3} value={editing.description || ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </Field>
            <Button className="w-full py-3" onClick={saveEdit}>Simpan perubahan</Button>
          </div>
        </Modal>
      )}

      {erasing && (
        <EraserEditor item={erasing} onClose={() => setErasing(null)}
          onSaved={() => { reload(); showToast("Background dirapikan, PNG transparan tersimpan."); }} />
      )}
    </div>
  );
}
