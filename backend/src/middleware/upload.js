const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"]);
const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const uploadsDir = path.resolve(__dirname, "..", "..", "..", "uploads");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : ".bin";
    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
    cb(null, uniqueName);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const mime = (file.mimetype || "").toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIMES.has(mime)) {
    const err = new Error(
      "Tipo de archivo no permitido. Solo se aceptan imágenes (JPG, PNG, WEBP) o PDF."
    );
    err.statusCode = 400;
    return cb(err, false);
  }
  return cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

function hasValidMagicBytes(buffer, ext) {
  if (!buffer || buffer.length < 4) return false;
  // JPEG: FF D8 FF
  if (ext === ".jpg" || ext === ".jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (ext === ".png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  // WEBP: RIFF....WEBP
  if (ext === ".webp") {
    if (buffer.length < 12) return false;
    const riff = buffer.slice(0, 4).toString("ascii");
    const webp = buffer.slice(8, 12).toString("ascii");
    return riff === "RIFF" && webp === "WEBP";
  }
  // PDF: %PDF (25 50 44 46)
  if (ext === ".pdf") {
    return (
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46
    );
  }
  return false;
}

function validateUploadedFileMagicBytes(req, res, next) {
  if (!req.file || !req.file.path) return next();

  const resolvedPath = path.resolve(req.file.path);
  if (!resolvedPath.startsWith(uploadsDir)) {
    try {
      fs.unlinkSync(resolvedPath);
    } catch {
      /* ignore */
    }
    return res.status(400).json({ error: "Ruta de archivo inválida." });
  }

  try {
    const fd = fs.openSync(resolvedPath, "r");
    const header = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, header, 0, 12, 0);
    fs.closeSync(fd);

    const ext = path.extname(req.file.filename || "").toLowerCase();
    if (!hasValidMagicBytes(header.slice(0, bytesRead), ext)) {
      fs.unlinkSync(resolvedPath);
      return res.status(400).json({
        error: "El contenido binario del archivo no coincide con su extensión declarada.",
      });
    }
    return next();
  } catch (err) {
    try {
      fs.unlinkSync(resolvedPath);
    } catch {
      /* ignore */
    }
    return res.status(400).json({ error: "No se pudo verificar el archivo subido." });
  }
}

module.exports = {
  upload,
  validateUploadedFileMagicBytes,
  MAX_FILE_SIZE_BYTES,
};
