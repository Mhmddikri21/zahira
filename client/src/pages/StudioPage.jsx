import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Canvas, FabricImage } from "fabric";
import { CATEGORIES, db, getBody } from "../database/db.js";
import { Button, Card, EmptyState, Field, Modal, Slider, inputClass } from "../components/ui.jsx";
import { downloadDataUrl } from "../utils/image.js";
import { useAppStore } from "../stores/useAppStore.js";

const STAGE_W = 640;
const STAGE_H = 960;
const SINGLE_CATEGORIES = new Set(["Tops", "Bottoms", "Dresses", "Shoes"]);

// Preset hanya posisi awal. Pakaian tidak otomatis mengikuti lekuk
// tubuh atau pose, pengguna bebas mengatur ulang semuanya manual.
const PLACEMENT = {
  Tops: { x: 0.5, y: 0.34, width: 0.58 },
  Bottoms: { x: 0.5, y: 0.66, width: 0.5 },
  Dresses: { x: 0.5, y: 0.52, width: 0.58 },
  Shoes: { x: 0.5, y: 0.94, width: 0.42 },
  Accessories: { x: 0.5, y: 0.2, width: 0.3 },
};
const ACCESSORY_PLACEMENT = {
  Hat: { x: 0.5, y: 0.09, width: 0.3 },
  Glasses: { x: 0.5, y: 0.16, width: 0.26 },
  Bag: { x: 0.78, y: 0.55, width: 0.32 },
  Watch: { x: 0.24, y: 0.55, width: 0.16 },
  Belt: { x: 0.5, y: 0.52, width: 0.44 },
};

export default function StudioPage() {
  const showToast = useAppStore((s) => s.showToast);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const outfitId = searchParams.get("outfit");

  const canvasElRef = useRef(null);
  const fabricRef = useRef(null);
  const bodyRef = useRef(null);
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const restoring = useRef(false);
  const panModeRef = useRef(false);

  const [body, setBody] = useState(undefined);
  const [clothes, setClothes] = useState([]);
  const [tab, setTab] = useState("Tops");
  const [selected, setSelected] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [panMode, setPanMode] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);
  const [saveOpen, setSaveOpen] = useState(false);
  const [outfitName, setOutfitName] = useState("");
  const [preview, setPreview] = useState(null);
  const [variations, setVariations] = useState([]);
  const [transparentExport, setTransparentExport] = useState(false);

  const syncSelection = useCallback(() => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!obj || obj.data?.isBody) {
      setSelected(null);
      return;
    }
    setSelected({
      name: obj.data?.name || "Pakaian",
      category: obj.data?.category || "",
      left: Math.round(obj.left),
      top: Math.round(obj.top),
      width: Math.round(obj.getScaledWidth()),
      height: Math.round(obj.getScaledHeight()),
      angle: Math.round(obj.angle || 0),
      opacity: Math.round((obj.opacity ?? 1) * 100),
      scale: Math.round((obj.scaleX || 1) * 100),
    });
  }, []);

  const serializeObjects = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return [];
    return canvas.getObjects()
      .filter((obj) => !obj.data?.isBody)
      .map((obj, index) => ({
        clothingId: obj.data?.clothingId,
        name: obj.data?.name,
        category: obj.data?.category,
        subcategory: obj.data?.subcategory,
        left: obj.left, top: obj.top,
        scaleX: obj.scaleX, scaleY: obj.scaleY,
        angle: obj.angle, opacity: obj.opacity,
        flipX: obj.flipX, flipY: obj.flipY,
        z: index,
      }));
  }, []);

  const pushHistory = useCallback(() => {
    if (restoring.current) return;
    undoStack.current.push(JSON.stringify(serializeObjects()));
    if (undoStack.current.length > 40) undoStack.current.shift();
    redoStack.current = [];
    setHistoryTick((t) => t + 1);
  }, [serializeObjects]);

  const addClothingObject = useCallback(async (item, saved = null, { replaceSingle = true } = {}) => {
    const canvas = fabricRef.current;
    if (!canvas) return null;
    if (replaceSingle && SINGLE_CATEGORIES.has(item.category)) {
      canvas.getObjects()
        .filter((obj) => obj.data?.category === item.category)
        .forEach((obj) => canvas.remove(obj));
    }
    const img = await FabricImage.fromURL(item.image);
    const preset = ACCESSORY_PLACEMENT[item.subcategory] || PLACEMENT[item.category] || PLACEMENT.Accessories;
    const targetWidth = STAGE_W * preset.width;
    const scale = targetWidth / img.width;
    img.set({
      left: saved?.left ?? STAGE_W * preset.x,
      top: saved?.top ?? STAGE_H * preset.y,
      originX: "center",
      originY: "center",
      scaleX: saved?.scaleX ?? scale,
      scaleY: saved?.scaleY ?? scale,
      angle: saved?.angle ?? 0,
      opacity: saved?.opacity ?? 1,
      flipX: saved?.flipX ?? false,
      flipY: saved?.flipY ?? false,
      cornerColor: "#171717",
      cornerStyle: "circle",
      transparentCorners: false,
      borderColor: "#c5a77d",
      data: {
        clothingId: item.id, name: item.name,
        category: item.category, subcategory: item.subcategory,
      },
    });
    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.requestRenderAll();
    syncSelection();
    return img;
  }, [syncSelection]);

  const restoreObjects = useCallback(async (objects) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    restoring.current = true;
    canvas.getObjects()
      .filter((obj) => !obj.data?.isBody)
      .forEach((obj) => canvas.remove(obj));
    const all = await db.clothes.toArray();
    for (const saved of [...objects].sort((a, b) => a.z - b.z)) {
      const item = all.find((c) => c.id === saved.clothingId);
      if (item) await addClothingObject(item, saved, { replaceSingle: false });
    }
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    restoring.current = false;
    syncSelection();
  }, [addClothingObject, syncSelection]);

  // Muat data awal.
  useEffect(() => {
    (async () => {
      setBody(await getBody());
      setClothes(await db.clothes.orderBy("createdAt").reverse().toArray());
    })();
  }, []);

  // Inisialisasi Fabric sekali body diketahui.
  useEffect(() => {
    if (!body || fabricRef.current || !canvasElRef.current) return;
    let disposed = false;
    const canvas = new Canvas(canvasElRef.current, {
      width: STAGE_W,
      height: STAGE_H,
      backgroundColor: "#ffffff",
      preserveObjectStacking: true,
    });
    fabricRef.current = canvas;

    (async () => {
      const bodyImg = await FabricImage.fromURL(body.image);
      if (disposed) return;
      const scale = Math.max(STAGE_W / bodyImg.width, STAGE_H / bodyImg.height);
      bodyImg.set({
        left: STAGE_W / 2, top: STAGE_H / 2,
        originX: "center", originY: "center",
        scaleX: scale, scaleY: scale,
        selectable: false, evented: false,
        data: { isBody: true },
      });
      bodyRef.current = bodyImg;
      canvas.add(bodyImg);
      canvas.sendObjectToBack(bodyImg);

      if (outfitId) {
        const outfit = await db.outfits.get(Number(outfitId));
        if (outfit) {
          setOutfitName(outfit.name);
          await restoreObjects(outfit.objects || []);
        }
      }
      undoStack.current = [JSON.stringify(serializeObjects())];
      setHistoryTick((t) => t + 1);
      canvas.requestRenderAll();
    })();

    const onChange = () => { syncSelection(); };
    const onModified = () => { syncSelection(); pushHistory(); };
    canvas.on("selection:created", onChange);
    canvas.on("selection:updated", onChange);
    canvas.on("selection:cleared", onChange);
    canvas.on("object:moving", onChange);
    canvas.on("object:scaling", onChange);
    canvas.on("object:rotating", onChange);
    canvas.on("object:modified", onModified);

    canvas.on("mouse:wheel", (opt) => {
      const next = Math.min(3, Math.max(0.4, canvas.getZoom() * (0.999 ** opt.e.deltaY)));
      canvas.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, next);
      setZoom(next);
      opt.e.preventDefault();
      opt.e.stopPropagation();
    });

    let panning = null;
    canvas.on("mouse:down", (opt) => {
      if (!panModeRef.current) return;
      panning = { x: opt.e.clientX, y: opt.e.clientY };
      canvas.selection = false;
    });
    canvas.on("mouse:move", (opt) => {
      if (!panning) return;
      const vpt = canvas.viewportTransform;
      vpt[4] += opt.e.clientX - panning.x;
      vpt[5] += opt.e.clientY - panning.y;
      panning = { x: opt.e.clientX, y: opt.e.clientY };
      canvas.requestRenderAll();
    });
    canvas.on("mouse:up", () => {
      panning = null;
      canvas.selection = true;
    });

    return () => {
      disposed = true;
      canvas.dispose();
      fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body]);

  useEffect(() => { panModeRef.current = panMode; }, [panMode]);

  function activeObject() {
    const obj = fabricRef.current?.getActiveObject();
    return obj && !obj.data?.isBody ? obj : null;
  }

  function updateSelected(patch) {
    const obj = activeObject();
    if (!obj) return;
    obj.set(patch);
    obj.setCoords();
    fabricRef.current.requestRenderAll();
    syncSelection();
  }

  async function wear(item) {
    await addClothingObject(item);
    pushHistory();
    showToast(`${item.name} dipasang. Geser sampai pas di badan.`);
  }

  async function undo() {
    if (undoStack.current.length < 2) return;
    redoStack.current.push(undoStack.current.pop());
    await restoreObjects(JSON.parse(undoStack.current[undoStack.current.length - 1]));
    setHistoryTick((t) => t + 1);
  }

  async function redo() {
    if (!redoStack.current.length) return;
    const next = redoStack.current.pop();
    undoStack.current.push(next);
    await restoreObjects(JSON.parse(next));
    setHistoryTick((t) => t + 1);
  }

  function exportImage(format = "png") {
    const canvas = fabricRef.current;
    if (!canvas) return null;
    const bodyImg = bodyRef.current;
    const prevBg = canvas.backgroundColor;
    const prevZoom = canvas.getZoom();
    const prevVpt = [...canvas.viewportTransform];
    if (transparentExport && format === "png") {
      if (bodyImg) bodyImg.visible = false;
      canvas.backgroundColor = "";
    }
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    canvas.discardActiveObject();
    const dataUrl = canvas.toDataURL({ format, quality: 0.95, multiplier: 2 });
    if (bodyImg) bodyImg.visible = true;
    canvas.backgroundColor = prevBg;
    canvas.setViewportTransform(prevVpt);
    canvas.setZoom(prevZoom);
    canvas.requestRenderAll();
    return dataUrl;
  }

  async function saveOutfit() {
    const objects = serializeObjects();
    if (!objects.length) {
      showToast("Pasang minimal satu pakaian dulu.");
      return;
    }
    const previewImg = exportImage("png");
    const data = {
      name: outfitName.trim() || "Outfit tanpa nama",
      preview: previewImg,
      objects,
      clothingIds: objects.map((o) => o.clothingId),
      updatedAt: Date.now(),
    };
    if (outfitId) {
      await db.outfits.update(Number(outfitId), data);
      showToast("Outfit diperbarui.");
    } else {
      const id = await db.outfits.add({ ...data, createdAt: Date.now() });
      showToast("Outfit tersimpan di My Outfits.");
      navigate(`/studio?outfit=${id}`, { replace: true });
    }
    setSaveOpen(false);
  }

  if (body === undefined) {
    return <p className="py-20 text-center text-soft">Memuat studio...</p>;
  }

  if (!body) {
    return (
      <EmptyState
        title="Upload foto tubuh dulu"
        text="Outfit Studio memakai foto full-body asli kamu, bukan manekin dan bukan avatar. Upload dulu di My Body, baru pakaian bisa dipasangkan."
        action={<Button onClick={() => navigate("/body")}>Upload foto tubuh</Button>}
      />
    );
  }

  const tabItems = clothes.filter((item) => item.category === tab);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-extrabold">Outfit Studio</h1>
          <p className="mt-1 text-sm text-soft">
            Preset cuma posisi awal. Pakaian tidak otomatis mengikuti lekuk tubuh,
            kamu yang mengatur posisi dan ukurannya manual sampai pas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setPreview(exportImage("png"))}>Preview</Button>
          <Button onClick={() => setSaveOpen(true)}>Save Outfit</Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[240px_minmax(0,1fr)_280px]">
        {/* Sidebar kiri: kategori pakaian */}
        <Card className="order-2 p-4 xl:order-1">
          <div className="flex gap-2 overflow-x-auto pb-2 xl:flex-col xl:overflow-visible">
            {Object.keys(CATEGORIES).map((cat) => (
              <button key={cat} onClick={() => setTab(cat)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-left text-sm font-semibold transition xl:rounded-2xl xl:px-4 xl:py-2.5 ${tab === cat ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`}>
                {cat}
                <span className="ml-2 text-xs opacity-60">{clothes.filter((c) => c.category === cat).length}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 xl:grid-cols-2">
            {tabItems.map((item) => (
              <button key={item.id} onClick={() => wear(item)} title={`Pakai ${item.name}`}
                className="checker overflow-hidden rounded-2xl border border-line transition hover:-translate-y-0.5 hover:border-ink">
                <img src={item.image} alt={item.name} className="aspect-square w-full object-contain p-1.5" />
                <span className="block truncate bg-white px-2 py-1 text-left text-[11px] font-semibold">{item.name}</span>
              </button>
            ))}
          </div>
          {tabItems.length === 0 && (
            <p className="mt-3 text-sm text-soft">
              Belum ada {tab.toLowerCase()}. <Link to="/wardrobe" className="font-semibold underline underline-offset-2">Upload di wardrobe</Link>.
            </p>
          )}
          {variations.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-soft">Variasi buat dibandingkan</h3>
              <div className="grid grid-cols-3 gap-2">
                {variations.map((variation, index) => (
                  <button key={index} onClick={() => restoreObjects(variation.objects)}
                    className="overflow-hidden rounded-xl border border-line hover:border-ink" title="Pakai variasi ini">
                    <img src={variation.preview} alt={`Variasi ${index + 1}`} className="aspect-[2/3] w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Canvas tengah */}
        <div className="order-1 xl:order-2">
          <Card className="overflow-hidden p-3">
            <div className="mx-auto w-full max-w-[560px]">
              <canvas ref={canvasElRef} className="h-auto w-full rounded-2xl border border-line" />
            </div>
          </Card>
          {/* Toolbar bawah */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={undo} disabled={undoStack.current.length < 2}>Undo</Button>
            <Button variant="ghost" onClick={redo} disabled={!redoStack.current.length}>Redo</Button>
            <Button variant={panMode ? "dark" : "ghost"} onClick={() => setPanMode(!panMode)}>
              {panMode ? "Mode geser canvas" : "Pan"}
            </Button>
            <div className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5">
              <button className="font-bold" onClick={() => {
                const next = Math.max(0.4, zoom - 0.15);
                fabricRef.current?.setZoom(next); setZoom(next);
              }}>−</button>
              <span className="text-xs font-semibold">{Math.round(zoom * 100)}%</span>
              <button className="font-bold" onClick={() => {
                const next = Math.min(3, zoom + 0.15);
                fabricRef.current?.setZoom(next); setZoom(next);
              }}>+</button>
            </div>
            <Button variant="ghost" onClick={() => {
              fabricRef.current?.setViewportTransform([1, 0, 0, 1, 0, 0]);
              fabricRef.current?.setZoom(1);
              setZoom(1);
            }}>Reset view</Button>
            <Button variant="ghost" onClick={async () => {
              await restoreObjects([]);
              pushHistory();
            }}>Clear Canvas</Button>
            <Button variant="ghost" onClick={() => {
              const objects = serializeObjects();
              if (!objects.length) { showToast("Pasang pakaian dulu buat bikin variasi."); return; }
              setVariations((v) => [...v, { objects, preview: exportImage("png") }]);
              showToast("Variasi disimpan buat dibandingkan.");
            }}>Simpan variasi</Button>
            <span className="hidden">{historyTick}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="h-4 w-4" checked={transparentExport}
                onChange={(e) => setTransparentExport(e.target.checked)} />
              Export PNG transparan (tanpa foto tubuh)
            </label>
            <div className="ml-auto flex gap-2">
              <Button variant="accent" onClick={() => downloadDataUrl(exportImage("png"), "outfit.png")}>Export PNG</Button>
              <Button variant="accent" onClick={() => downloadDataUrl(exportImage("jpeg"), "outfit.jpg")}>Export JPEG</Button>
            </div>
          </div>
        </div>

        {/* Sidebar kanan: properti item terpilih */}
        <Card className="order-3 h-fit p-5">
          <h2 className="mb-4 font-display text-lg font-bold">Selected Item</h2>
          {!selected ? (
            <p className="text-sm text-soft">
              Klik pakaian di canvas buat mengatur posisi, ukuran, rotasi, transparansi, dan layer-nya.
              Drag langsung di canvas juga bisa, pakai mouse atau sentuh.
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="font-display font-bold">{selected.name}</p>
                <p className="text-xs text-soft">{selected.category}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Position X">
                  <input type="number" className={inputClass} value={selected.left}
                    onChange={(e) => updateSelected({ left: Number(e.target.value) })} />
                </Field>
                <Field label="Position Y">
                  <input type="number" className={inputClass} value={selected.top}
                    onChange={(e) => updateSelected({ top: Number(e.target.value) })} />
                </Field>
                <Field label="Width">
                  <input type="number" className={inputClass} value={selected.width}
                    onChange={(e) => {
                      const obj = activeObject();
                      if (obj) updateSelected({ scaleX: Number(e.target.value) / obj.width });
                    }} />
                </Field>
                <Field label="Height">
                  <input type="number" className={inputClass} value={selected.height}
                    onChange={(e) => {
                      const obj = activeObject();
                      if (obj) updateSelected({ scaleY: Number(e.target.value) / obj.height });
                    }} />
                </Field>
              </div>
              <Slider label="Scale" value={selected.scale} min={5} max={300} unit="%"
                onChange={(v) => updateSelected({ scaleX: v / 100, scaleY: v / 100 })} />
              <Slider label="Rotation" value={selected.angle} min={-180} max={180} unit="°"
                onChange={(v) => updateSelected({ angle: v })} />
              <Slider label="Opacity" value={selected.opacity} min={10} max={100} unit="%"
                onChange={(v) => updateSelected({ opacity: v / 100 })} />
              <div className="grid grid-cols-2 gap-2">
                <Button variant="ghost" onClick={() => {
                  const obj = activeObject();
                  if (obj) { fabricRef.current.bringObjectForward(obj); fabricRef.current.requestRenderAll(); pushHistory(); }
                }}>Bring Forward</Button>
                <Button variant="ghost" onClick={() => {
                  const obj = activeObject();
                  if (obj) { fabricRef.current.sendObjectBackwards(obj); fabricRef.current.requestRenderAll(); pushHistory(); }
                }}>Send Backward</Button>
                <Button variant="ghost" onClick={async () => {
                  const obj = activeObject();
                  if (!obj) return;
                  const clone = await obj.clone();
                  clone.set({ left: obj.left + 24, top: obj.top + 24, data: { ...obj.data } });
                  fabricRef.current.add(clone);
                  fabricRef.current.setActiveObject(clone);
                  fabricRef.current.requestRenderAll();
                  syncSelection();
                  pushHistory();
                }}>Duplicate</Button>
                <Button variant="danger" onClick={() => {
                  const obj = activeObject();
                  if (!obj) return;
                  fabricRef.current.remove(obj);
                  fabricRef.current.discardActiveObject();
                  fabricRef.current.requestRenderAll();
                  syncSelection();
                  pushHistory();
                }}>Delete</Button>
              </div>
              <Button variant="ghost" className="w-full" onClick={pushHistory}>Terapkan perubahan</Button>
            </div>
          )}
        </Card>
      </div>

      {saveOpen && (
        <Modal title="Save Outfit" onClose={() => setSaveOpen(false)}>
          <Field label="Nama outfit">
            <input className={inputClass} value={outfitName} placeholder="Contoh: Casual Jumat"
              onChange={(e) => setOutfitName(e.target.value)} autoFocus />
          </Field>
          <Button className="mt-5 w-full py-3" onClick={saveOutfit}>
            {outfitId ? "Perbarui outfit" : "Simpan outfit"}
          </Button>
        </Modal>
      )}

      {preview && (
        <Modal title="Preview hasil" onClose={() => setPreview(null)}>
          <img src={preview} alt="Preview outfit" className="mx-auto max-h-[65vh] rounded-2xl border border-line object-contain" />
          <div className="mt-5 flex gap-3">
            <Button className="flex-1" onClick={() => downloadDataUrl(preview, "outfit.png")}>Download PNG</Button>
            <Button variant="ghost" className="flex-1" onClick={() => setPreview(null)}>Tutup</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
