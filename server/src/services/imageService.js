const sharp = require("sharp");

// Image processing non-AI di server: resize, trim margin transparan,
// normalisasi ke PNG. Dipakai hanya kalau client memanggil API ini,
// foto tidak pernah dikirim ke server secara default.
async function processImage(buffer, { maxSize = 1000, trim = true } = {}) {
  let pipeline = sharp(buffer).rotate();
  const metadata = await pipeline.metadata();
  const longest = Math.max(metadata.width || 0, metadata.height || 0);
  if (longest > maxSize) {
    pipeline = pipeline.resize({
      width: metadata.width >= metadata.height ? maxSize : undefined,
      height: metadata.height > metadata.width ? maxSize : undefined,
      fit: "inside",
    });
  }
  if (trim) {
    try {
      pipeline = pipeline.trim();
    } catch {
      // Gambar tanpa margin yang bisa dipotong, lanjut apa adanya.
    }
  }
  const output = await pipeline.png().toBuffer();
  const info = await sharp(output).metadata();
  return {
    image: `data:image/png;base64,${output.toString("base64")}`,
    width: info.width,
    height: info.height,
    format: "png",
  };
}

module.exports = { processImage };
