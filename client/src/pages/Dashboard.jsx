import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { db, getBody } from "../database/db.js";
import { Button, Card, EmptyState } from "../components/ui.jsx";
import { formatDate } from "../utils/image.js";

export default function Dashboard() {
  const [body, setBody] = useState(null);
  const [clothesCount, setClothesCount] = useState(0);
  const [outfits, setOutfits] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      setBody(await getBody());
      setClothesCount(await db.clothes.count());
      setOutfits(await db.outfits.orderBy("createdAt").reverse().limit(4).toArray());
    })();
  }, []);

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-[2rem] bg-gradient-to-br from-lavender/40 via-peach/40 to-accent/30 p-6 sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Zahira | style has no limits</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Coba outfit di foto<br />badan kamu sendiri.
          </h1>
          <p className="mt-3 max-w-xl text-soft">
            Upload foto full-body, masukkan koleksi pakaianmu, lalu mix and match di Outfit Studio.
            Tanpa login, posisi pakaian kamu atur sendiri sampai pas.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="ghost" onClick={() => navigate("/body")}>Upload Body Photo</Button>
          <Button variant="ghost" onClick={() => navigate("/wardrobe")}>Add Clothing</Button>
          <Button onClick={() => navigate("/studio")}>Buka Outfit Studio</Button>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <Card className="overflow-hidden">
          {body ? (
            <img src={body.image} alt="Foto full-body kamu" className="aspect-[2/3] w-full object-cover" />
          ) : (
            <div className="flex aspect-[2/3] flex-col items-center justify-center gap-3 bg-paper p-6 text-center">
              <div className="text-4xl">🧍</div>
              <p className="text-sm text-soft">Belum ada foto tubuh. Upload foto full-body berdiri menghadap kamera.</p>
              <Button onClick={() => navigate("/body")}>Upload foto tubuh</Button>
            </div>
          )}
          <div className="p-5">
            <h3 className="font-display font-bold">My Body</h3>
            <p className="text-sm text-soft">{body ? "Foto tubuh utama siap dipakai di studio." : "Belum diatur."}</p>
          </div>
        </Card>

        <Card className="p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-soft">Koleksi pakaian</p>
          <p className="mt-3 font-display text-6xl font-extrabold">{clothesCount}</p>
          <p className="mt-2 text-sm text-soft">item di virtual wardrobe kamu.</p>
          <Button variant="ghost" className="mt-6" onClick={() => navigate("/wardrobe")}>Kelola wardrobe</Button>
        </Card>

        <Card className="p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-soft">Outfit tersimpan</p>
          <p className="mt-3 font-display text-6xl font-extrabold">{outfits.length}</p>
          <p className="mt-2 text-sm text-soft">kombinasi terakhir yang kamu buat.</p>
          <Button variant="ghost" className="mt-6" onClick={() => navigate("/outfits")}>Lihat semua outfit</Button>
        </Card>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold">Recently Created Outfits</h2>
          <Link to="/outfits" className="text-sm font-semibold underline underline-offset-4">Lihat semua</Link>
        </div>
        {outfits.length === 0 ? (
          <EmptyState
            title="Belum ada outfit"
            text="Masuk ke Outfit Studio, pasangkan pakaian ke foto tubuhmu, lalu simpan kombinasinya di sini."
            action={<Button onClick={() => navigate("/studio")}>Mulai mix and match</Button>}
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {outfits.map((outfit) => (
              <button key={outfit.id} onClick={() => navigate(`/studio?outfit=${outfit.id}`)}
                className="overflow-hidden rounded-3xl border border-line bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                <img src={outfit.preview} alt={outfit.name} className="aspect-[2/3] w-full object-cover" />
                <div className="p-4">
                  <p className="truncate font-display font-bold">{outfit.name}</p>
                  <p className="text-xs text-soft">{formatDate(outfit.createdAt)}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
