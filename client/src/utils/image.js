// Utilitas gambar: semua dikerjakan lokal di browser pakai Canvas.
// Remove background punya tiga mode: "mediapipe" dan "imgly" adalah AI
// lokal gratis, "plain" adalah flood fill non-AI buat background polos.
import { removeBackgroundImgly, removeBackgroundMediaPipe } from "../services/backgroundRemoval.js";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateImageFile(file) {
  if (!file) return "Tidak ada file dipilih.";
  if (!ACCEPTED_TYPES.includes(file.type)) return "Format harus JPG, PNG, atau WEBP.";
  if (file.size > MAX_FILE_BYTES) return "Ukuran file maksimal 10 MB.";
  return null;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar rusak atau tidak bisa dibaca."));
    img.src = src;
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("File tidak bisa dibaca."));
    reader.readAsDataURL(file);
  });
}

// Hapus background polos warna apa pun pakai flood fill dari tepi,
// dengan penghalang garis tepi baju supaya baju putih di background
// putih tidak ikut terhapus. Bukan AI, murni image processing.
export function removePlainBackground(ctx, width, height, strength = 55) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const cornerColor = (cx, cy) => {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.max(0, cy - 2); y <= Math.min(height - 1, cy + 2); y++) {
      for (let x = Math.max(0, cx - 2); x <= Math.min(width - 1, cx + 2); x++) {
        const i = (y * width + x) * 4;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
    }
    return [r / n, g / n, b / n];
  };
  const corners = [
    cornerColor(0, 0), cornerColor(width - 1, 0),
    cornerColor(0, height - 1), cornerColor(width - 1, height - 1),
  ];
  const distanceToBg = (i) => Math.min(...corners.map(([r, g, b]) =>
    Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b)));
  const colorDiff = (i, j) => Math.hypot(
    data[i] - data[j], data[i + 1] - data[j + 1], data[i + 2] - data[j + 2]);

  const threshold = 4 + strength * 0.12;
  const feather = 26;
  const edgeLimit = 4 + strength * 0.08;

  const visited = new Uint8Array(width * height);
  const stack = [];
  const push = (idx) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    stack.push(idx);
  };
  for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1); }

  while (stack.length) {
    const idx = stack.pop();
    const i = idx * 4;
    if (data[i + 3] >= 12) {
      const dist = distanceToBg(i);
      if (dist > threshold + feather) continue;
      if (dist > threshold) {
        data[i + 3] = Math.round(data[i + 3] * (dist - threshold) / feather);
        continue;
      }
      data[i + 3] = 0;
    }
    const x = idx % width;
    const y = Math.floor(idx / width);
    const neighbors = [];
    if (x + 1 < width) neighbors.push([idx + 1, 1, 0]);
    if (x - 1 >= 0) neighbors.push([idx - 1, -1, 0]);
    if (y + 1 < height) neighbors.push([idx + width, 0, 1]);
    if (y - 1 >= 0) neighbors.push([idx - width, 0, -1]);
    for (const [nIdx, dx, dy] of neighbors) {
      if (visited[nIdx]) continue;
      const j = nIdx * 4;
      const aheadX = Math.min(width - 1, Math.max(0, x + dx * 10));
      const aheadY = Math.min(height - 1, Math.max(0, y + dy * 10));
      const ahead = (aheadY * width + aheadX) * 4;
      const sharpEdge = colorDiff(i, j) > edgeLimit || colorDiff(i, ahead) > edgeLimit * 1.2;
      if (data[j + 3] >= 12 && sharpEdge && distanceToBg(j) > 7) {
        visited[nIdx] = 1;
        continue;
      }
      push(nIdx);
    }
  }
  ctx.putImageData(imageData, 0, 0);
}

function trimTransparent(canvas) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return canvas;
  const pad = 6;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext("2d").drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

// Proses file gambar: kecilkan, opsional hapus background, potong margin.
// removeBgMode: "none" | "plain" | "mediapipe" | "imgly"
export async function processImageFile(file, {
  maxSize = 1000, removeBg = false, bgStrength = 55, removeBgMode, onProgress,
} = {}) {
  const error = validateImageFile(file);
  if (error) throw new Error(error);
  const mode = removeBgMode || (removeBg ? "plain" : "none");

  let source = file;
  if (mode === "imgly") {
    try {
      source = await removeBackgroundImgly(file, onProgress);
    } catch (err) {
      throw new Error(`Penghapusan background gagal: ${err.message || err}. Periksa koneksi internet buat download pertama, atau pilih background polos.`);
    }
  }

  const src = await fileToDataUrl(source);
  const img = await loadImage(src);
  const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  if (mode === "plain") {
    removePlainBackground(ctx, canvas.width, canvas.height, bgStrength);
  } else if (mode === "mediapipe") {
    try {
      await removeBackgroundMediaPipe(canvas, onProgress);
    } catch (err) {
      throw new Error(`Penghapusan background gagal: ${err.message || err}. Coba pilihan lain atau pakai foto apa adanya.`);
    }
  }

  const finalCanvas = mode !== "none" ? trimTransparent(canvas) : canvas;
  return finalCanvas.toDataURL("image/png");
}

// Transform foto badan: crop rasio 2:3, zoom, geser, rotasi.
export async function transformBodyImage(src, { zoom = 1, offsetX = 0, offsetY = 0, rotation = 0, transparent = false } = {}) {
  const img = await loadImage(src);
  const W = 800, H = 1200;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!transparent) {
    ctx.fillStyle = "#f4f1ea";
    ctx.fillRect(0, 0, W, H);
  }
  const baseScale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const scale = baseScale * zoom;
  ctx.translate(W / 2 + offsetX, H / 2 + offsetY);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  return canvas.toDataURL("image/png");
}

export function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatDate(ts) {
  return new Date(ts).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
