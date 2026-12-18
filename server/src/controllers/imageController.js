const { processImage } = require("../services/imageService");

async function processUploadedImage(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: "File gambar wajib dikirim di field 'image'." });
  }
  try {
    const maxSize = Math.min(2000, Math.max(100, Number(req.body.maxSize) || 1000));
    const trim = req.body.trim !== "false";
    const result = await processImage(req.file.buffer, { maxSize, trim });
    return res.json(result);
  } catch (err) {
    return res.status(422).json({ error: "Gambar tidak bisa diproses. Pastikan formatnya JPG, PNG, atau WEBP." });
  }
}

module.exports = { processUploadedImage };
