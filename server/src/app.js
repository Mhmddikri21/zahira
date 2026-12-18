const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const imageRoutes = require("./routes/imageRoutes");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
// Cross-origin isolation supaya SharedArrayBuffer tersedia dan
// imgly ISNet bisa jalan multi-thread, bukan single-thread yang lambat.
// COEP credentialless dipilih supaya font Google dan CDN model imgly
// tetap bisa dimuat.
app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  next();
});
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "virtual-outfit-studio-server", version: "1.0.0" });
});

app.use("/api", imageRoutes);

// WASM MediaPipe disajikan dari node_modules client supaya tidak
// tergantung CDN untuk runtime-nya.
const mediapipeWasm = path.join(__dirname, "..", "..", "client", "node_modules", "@mediapipe", "tasks-vision", "wasm");
if (fs.existsSync(mediapipeWasm)) {
  app.use("/mediapipe-wasm", express.static(mediapipeWasm));
}

// Sajikan hasil build client kalau ada, supaya cukup satu perintah start.
const clientDist = path.join(__dirname, "..", "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    return res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  app.get("/", (req, res) => {
    res.json({
      message: "API jalan. Build client dulu dengan npm run build, atau jalankan mode dev di port 5173.",
    });
  });
}

// Error handler, termasuk error upload Multer.
app.use((err, req, res, next) => {
  if (err && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "Ukuran file maksimal 10 MB." });
  }
  return res.status(400).json({ error: err.message || "Request tidak valid." });
});

app.listen(PORT, () => {
  console.log(`Virtual Outfit Studio server jalan di http://localhost:${PORT}`);
});
