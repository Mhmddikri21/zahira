const express = require("express");
const multer = require("multer");
const { processUploadedImage } = require("../controllers/imageController");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    cb(allowed.includes(file.mimetype) ? null : new Error("Format harus JPG, PNG, atau WEBP."), allowed.includes(file.mimetype));
  },
});

router.post("/images/process", upload.single("image"), processUploadedImage);

module.exports = router;
