import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const hash = crypto.randomBytes(8).toString("hex");
    const prefix = file.mimetype.startsWith("video/") ? "vid" : "img";
    cb(null, `${prefix}_${Date.now()}_${hash}${ext}`);
  }
});

const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const fileFilter = (req, file, cb) => {
  // Allow images (as before) and now also video, so hero/section media can
  // be uploaded through the CMS/admin editor and served from /uploads
  // instead of being bundled into the frontend build.
  if (file.mimetype.startsWith("image/") || ALLOWED_VIDEO_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const error = new Error("Only image files (or mp4/webm/mov video) are allowed!");
    error.status = 400;
    cb(error, false);
  }
};

export const upload = multer({
  storage,
  // Images are typically small; video needs more headroom. Multer applies
  // this as a single ceiling, so it's sized for video and is still a
  // perfectly reasonable cap for images.
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter
});