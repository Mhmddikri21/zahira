# Zahira

Virtual fitting room dengan penghapus background lokal gratis. Upload foto full-body asli kamu, masukkan koleksi
pakaian pribadi ke virtual wardrobe, lalu mix and match di Outfit Studio dengan
editor canvas Fabric.js. Semua data pribadi disimpan lokal di IndexedDB browser,
tidak dikirim ke cloud, dan tidak perlu login.

## Stack

- Frontend: React, Vite, JavaScript, Tailwind CSS, Fabric.js, React Router, Zustand, Axios
- Penghapus background lokal, pilih sesuai isi foto: khusus foto orang
  (MediaPipe Selfie Segmenter, Apache-2.0, model 244 KB ikut dibundel),
  pakaian dan objek (@imgly/background-removal ISNet, AGPL/komersial,
  download sekitar 30 MB sekali lalu di-cache), background polos satu
  warna, atau tidak dihapus. Foto badan default tidak dihapus dan tidak
  dibuat transparan. Foto tidak dikirim ke server.
- Backend: Node.js, Express, Multer, Sharp (image processing opsional lewat API)
- Database lokal: IndexedDB via Dexie.js, LocalStorage hanya untuk preferensi

## Cara menjalankan

Butuh Node.js 18 ke atas.

Mode produksi, satu server:

```bash
npm run install:all
npm run build
npm start
```

Lalu buka http://localhost:4000

Di Windows bisa double-click `START.bat`, dia install dependency kalau belum ada,
build client, lalu menjalankan server dan membuka browser.

Mode development, dua terminal:

```bash
npm run install:all
npm run dev:server
npm run dev
```

Lalu buka http://localhost:5173

## Fitur

- Dashboard: preview foto tubuh, jumlah koleksi, outfit terakhir, quick access
- My Body: upload foto full-body maksimal 10 MB, crop rasio 2:3, zoom, geser,
  rotasi, ganti dan hapus foto, foto dipakai apa adanya tanpa transparansi
- My Wardrobe: kategori Tops, Bottoms, Dresses, Shoes, Accessories dengan
  subkategori, metadata nama warna deskripsi, search, filter, sort, grid dan
  list view, edit, hapus, penghapus background otomatis buat pakaian, mode polos dengan penghalang
  garis tepi baju, plus eraser manual buat merapikan background
- Outfit Studio: canvas Fabric.js, drag, resize, rotate, zoom, pan, selection,
  layer ordering, properti X Y width height rotation opacity scale, duplicate,
  delete, undo, redo, reset view, clear canvas, preview, simpan variasi buat
  dibandingkan, preset posisi awal per kategori
- Mix and match: satu atasan, satu bawahan atau dress, satu sepatu, banyak
  aksesori, mengganti satu item tidak menghapus item lain
- My Outfits: preview, nama, tanggal, daftar pakaian, open dan edit dengan
  posisi persis semula, rename, duplicate, delete, download
- Export PNG dan JPEG resolusi 2x, opsi PNG transparan tanpa foto tubuh
- Backup dan restore JSON termasuk gambar, peringatan data browser di Settings

## Catatan jujur

Ini bukan virtual try-on otomatis. Pakaian tidak otomatis mengikuti lekuk tubuh atau
pose manusia. Preset hanya posisi awal, kamu yang mengatur posisi dan ukuran
pakaian manual sampai pas di foto tubuhmu. Hasil paling bagus dari foto
full-body berdiri tegak menghadap kamera dan foto pakaian background polos
yang kontras dengan warna bajunya.

## API server

- `GET /api/health` status server
- `POST /api/images/process` multipart field `image`, opsi `maxSize` dan
  `trim`, membalas PNG base64 hasil resize dan trim Sharp. Client tidak
  memanggil endpoint ini secara default demi privasi foto.
