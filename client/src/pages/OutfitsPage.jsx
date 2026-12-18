import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../database/db.js";
import { Button, Card, EmptyState, Field, Modal, inputClass } from "../components/ui.jsx";
import { downloadDataUrl, formatDate } from "../utils/image.js";
import { useAppStore } from "../stores/useAppStore.js";

export default function OutfitsPage() {
  const showToast = useAppStore((s) => s.showToast);
  const navigate = useNavigate();
  const [outfits, setOutfits] = useState([]);
  const [clothes, setClothes] = useState([]);
  const [renaming, setRenaming] = useState(null);

  async function reload() {
    setOutfits(await db.outfits.orderBy("createdAt").reverse().toArray());
    setClothes(await db.clothes.toArray());
  }
  useEffect(() => { reload(); }, []);

  function clothingNames(outfit) {
    return (outfit.objects || [])
      .map((obj) => clothes.find((c) => c.id === obj.clothingId)?.name || obj.name)
      .filter(Boolean);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-extrabold">My Outfits</h1>
          <p className="mt-2 text-soft">Semua kombinasi yang sudah kamu simpan. Dibuka lagi, posisinya kembali persis seperti semula.</p>
        </div>
        <Button onClick={() => navigate("/studio")}>Buat outfit baru</Button>
      </div>

      {outfits.length === 0 ? (
        <EmptyState title="Belum ada outfit tersimpan"
          text="Buat kombinasi pertamamu di Outfit Studio lalu klik Save Outfit."
          action={<Button onClick={() => navigate("/studio")}>Ke Outfit Studio</Button>} />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {outfits.map((outfit) => (
            <Card key={outfit.id} className="overflow-hidden">
              <img src={outfit.preview} alt={outfit.name} className="aspect-[2/3] w-full object-cover" />
              <div className="space-y-2 p-4">
                <p className="truncate font-display font-bold">{outfit.name}</p>
                <p className="text-xs text-soft">{formatDate(outfit.createdAt)}</p>
                <p className="line-clamp-2 min-h-8 text-xs text-soft">
                  {clothingNames(outfit).join(", ") || "Tanpa daftar pakaian"}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button className="px-3 py-1.5 text-xs" onClick={() => navigate(`/studio?outfit=${outfit.id}`)}>Open / Edit</Button>
                  <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => setRenaming({ ...outfit })}>Rename</Button>
                  <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={async () => {
                    const { id, ...rest } = outfit;
                    await db.outfits.add({ ...rest, name: `${outfit.name} (salinan)`, createdAt: Date.now(), updatedAt: Date.now() });
                    reload();
                    showToast("Outfit diduplikat.");
                  }}>Duplicate</Button>
                  <Button variant="ghost" className="px-3 py-1.5 text-xs"
                    onClick={() => downloadDataUrl(outfit.preview, `${outfit.name}.png`)}>Download</Button>
                  <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={async () => {
                    if (!confirm(`Hapus outfit ${outfit.name}?`)) return;
                    await db.outfits.delete(outfit.id);
                    reload();
                  }}>Delete</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {renaming && (
        <Modal title="Rename outfit" onClose={() => setRenaming(null)}>
          <Field label="Nama baru">
            <input className={inputClass} value={renaming.name} autoFocus
              onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} />
          </Field>
          <Button className="mt-5 w-full py-3" onClick={async () => {
            await db.outfits.update(renaming.id, { name: renaming.name.trim() || renaming.name, updatedAt: Date.now() });
            setRenaming(null);
            reload();
            showToast("Nama outfit diperbarui.");
          }}>Simpan nama</Button>
        </Modal>
      )}
    </div>
  );
}
