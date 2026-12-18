// Remove background AI lokal, gratis, jalan di browser.
// Foto tidak dikirim ke server mana pun. Model di-download sekali
// dari CDN lalu di-cache browser.
//
// 1. MediaPipe Selfie Segmenter (Google, Apache-2.0): khusus manusia,
//    cocok buat foto full-body dengan background ramai.
// 2. @imgly/background-removal ISNet (AGPL/komersial): umum, cocok buat
//    foto pakaian dan objek dengan background ramai.

let segmenterPromise = null;

async function getMediaPipeSegmenter(onProgress) {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      onProgress?.("Menyiapkan penghapus background...");
      const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
      // WASM disajikan server lokal dari node_modules.
      const wasmPath = ["localhost", "127.0.0.1"].includes(window.location.hostname)
        ? "/mediapipe-wasm"
        : "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
      const vision = await FilesetResolver.forVisionTasks(wasmPath);
      return ImageSegmenter.createFromOptions(vision, {
        baseOptions: {
          // Model kecil 244 KB ikut dibundel di public/models,
          // jadi tidak perlu download dari CDN sama sekali.
          modelAssetPath: "/models/selfie_segmenter.tflite",
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        outputCategoryMask: true,
        outputConfidenceMasks: false,
      });
    })().catch((err) => {
      segmenterPromise = null;
      throw err;
    });
  }
  return segmenterPromise;
}

// Terapkan mask manusia MediaPipe ke canvas yang sudah berisi foto.
export async function removeBackgroundMediaPipe(canvas, onProgress) {
  const segmenter = await getMediaPipeSegmenter(onProgress);
  onProgress?.("Menghapus background foto orang...");
  const result = segmenter.segment(canvas);
  const mask = result.categoryMask;
  if (!mask) throw new Error("Penghapus background tidak mengembalikan hasil.");

  const maskData = mask.getAsUint8Array();
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = mask.width;
  maskCanvas.height = mask.height;
  const maskCtx = maskCanvas.getContext("2d");
  const maskImage = maskCtx.createImageData(mask.width, mask.height);
  for (let i = 0; i < maskData.length; i++) {
    // Mask selfie segmenter: nilai 0 menandai orang, selain itu background.
    maskImage.data[i * 4 + 3] = maskData[i] === 0 ? 255 : 0;
  }
  maskCtx.putImageData(maskImage, 0, 0);
  mask.close?.();
  result.close?.();

  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(maskCanvas, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

// imgly ISNet: terima File/Blob, kembalikan Blob PNG transparan.
export async function removeBackgroundImgly(file, onProgress) {
  onProgress?.("Menyiapkan penghapus background, download pertama sekitar 30 MB...");
  const { removeBackground } = await import("@imgly/background-removal");
  const blob = await removeBackground(file, {
    model: "small",
    output: { format: "image/png", quality: 1, type: "foreground" },
    progress: (key, current, total) => {
      if (total > 0) {
        onProgress?.(`Menghapus background: ${key} ${Math.round((current / total) * 100)}%`);
      }
    },
  });
  return blob;
}
