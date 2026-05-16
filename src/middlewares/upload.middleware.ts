import multer from 'multer';
import path from 'path';
import fs from 'fs';

const uploadDir = path.join(process.cwd(), 'uploads', 'selfies');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    // Always save as .jpg regardless of original extension
    cb(null, `selfie_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`);
  },
});

const fileFilter = (_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Accept any image/* mimetype — camera package may send
  // image/jpg, image/jpeg, image/octet-stream, or no mimetype at all
  if (
    file.mimetype.startsWith('image/') ||
    file.mimetype === 'application/octet-stream' ||
    file.mimetype === ''
  ) {
    cb(null, true);
  } else {
    cb(new Error(`File type not allowed: ${file.mimetype}`));
  }
};

export const uploadSelfie = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});
