import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import { fileURLToPath } from "url";

// Resolve media against the application files, not Passenger's process cwd.
export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// SECURITY: the saved file's extension must come from this fixed map, never
// from file.originalname or the client-declared mimetype directly. Both are
// attacker-controlled — a request can claim any Content-Type and any
// filename it likes. express.static() serves files by extension, so
// trusting either one lets an attacker upload e.g. "x.html" (or "x.svg",
// which can carry an inline <script>) declared as image/png, and get it
// served back as real HTML/SVG from your own origin — stored XSS. Mapping
// through this allowlist means the extension on disk can only ever be one
// of the safe values below, regardless of what the request claims.
const MIME_EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};
// Deliberately excludes image/svg+xml: SVG is XML and can embed <script> or
// event-handler attributes that execute when the file is opened directly —
// a real risk for product photos / CMS media where no one actually needs
// vector uploads. If SVG support is ever needed, it must be sanitized
// server-side (strip <script>, on*, foreignObject) before being accepted,
// not just allowed through here.

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = MIME_EXTENSIONS[file.mimetype];
    const hash = crypto.randomBytes(8).toString("hex");
    const prefix = file.mimetype.startsWith("video/") ? "vid" : "img";
    cb(null, `${prefix}_${Date.now()}_${hash}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Allow only the exact mimetypes we have a safe extension mapping for
  // (see MIME_EXTENSIONS above) — not a broad "starts with image/" check,
  // which would also let image/svg+xml through.
  if (MIME_EXTENSIONS[file.mimetype]) {
    cb(null, true);
  } else {
    const error = new Error("Only JPG, PNG, WEBP, GIF images (or MP4/WEBM/MOV video) are allowed!");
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

export const cmsVideoUpload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => file.mimetype === "video/mp4"
    ? cb(null, true)
    : cb(Object.assign(new Error("Brand film must be an MP4 video."), { status: 400 }), false),
}).single("video");

// ─── Product media: gallery images + one reel/demo video ────────────────────
// Phone-shot reels in good quality (1080p, 30–60s) commonly land between
// 40MB and 150MB, so the ceiling here is sized for that. Multer only supports
// one fileSize limit per instance, so images get their own (lower) cap
// enforced in the product controller after upload — see MAX_IMAGE_BYTES.
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200MB
export const MAX_IMAGE_BYTES = 50 * 1024 * 1024; // 50MB

// Each field only accepts its own kind of file: images in `images`, video in
// `video`. Stops a video being slipped in as a gallery "image" and vice versa.
const productMediaFilter = (req, file, cb) => {
  const allowed = MIME_EXTENSIONS[file.mimetype];
  const isVideo = file.mimetype.startsWith("video/");
  if (allowed && file.fieldname === "video" && isVideo) return cb(null, true);
  if (allowed && file.fieldname === "images" && !isVideo) return cb(null, true);

  const error = new Error(
    file.fieldname === "video"
      ? "The product video must be an MP4, WEBM or MOV file."
      : "Product images must be JPG, PNG, WEBP or GIF files."
  );
  error.status = 400;
  cb(error, false);
};

export const productMediaUpload = multer({
  storage,
  limits: { fileSize: MAX_VIDEO_BYTES, files: 6 },
  fileFilter: productMediaFilter,
}).fields([
  { name: "images", maxCount: 5 },
  { name: "video", maxCount: 1 },
]);
// ─── CSV imports: admin panel bulk customer/order imports ───────────────────
// Accepts .csv files (by extension or common CSV mime types) and gives them a
// fixed .csv extension on disk, never trusting the client-declared name.
export const csvUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `csv_import_${Date.now()}_${crypto.randomBytes(8).toString("hex")}.csv`),
  }),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const name = String(file.originalname || "").toLowerCase();
    const ok = name.endsWith(".csv") ||
      file.mimetype === "text/csv" ||
      file.mimetype === "application/csv" ||
      file.mimetype === "application/vnd.ms-excel" ||
      file.mimetype === "text/plain";
    if (ok) return cb(null, true);
    cb(Object.assign(new Error("Please upload a CSV file (.csv)."), { status: 400 }), false);
  },
});

// ─── Return photos: up to 4 images showing damage / the wrong item ─────────
export const returnPhotosUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => {
    if (MIME_EXTENSIONS[file.mimetype] && file.mimetype.startsWith("image/")) return cb(null, true);
    cb(Object.assign(new Error("Photos must be JPG, PNG, WEBP or GIF images."), { status: 400 }), false);
  },
}).array("photos", 4);

// Review screenshots can contain private social profile details. Keep these
// outside the public /api/uploads static directory and serve them only from
// an authenticated admin route.
const privateReviewDir = path.join(process.cwd(), "private_uploads", "reviews");
if (!fs.existsSync(privateReviewDir)) fs.mkdirSync(privateReviewDir, { recursive: true });
const REVIEW_IMAGE_EXTENSIONS = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
export const reviewScreenshotUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, privateReviewDir),
    filename: (_req, file, cb) => cb(null, `review_${Date.now()}_${crypto.randomBytes(8).toString("hex")}${REVIEW_IMAGE_EXTENSIONS[file.mimetype] || ".img"}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => REVIEW_IMAGE_EXTENSIONS[file.mimetype]
    ? cb(null, true)
    : cb(Object.assign(new Error("Review screenshots must be JPG, PNG, WEBP or GIF images."), { status: 400 }), false),
}).single("screenshot");

// Courier receipts contain shipment/account details and stay outside public uploads.
const privateShipmentReceiptDir = path.join(process.cwd(), "private_uploads", "shipment_receipts");
if (!fs.existsSync(privateShipmentReceiptDir)) fs.mkdirSync(privateShipmentReceiptDir, { recursive: true });
const SHIPMENT_RECEIPT_EXTENSIONS = {
  "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf",
};
export const shipmentReceiptUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, privateShipmentReceiptDir),
    filename: (_req, file, cb) => cb(null, `shipment_${Date.now()}_${crypto.randomBytes(8).toString("hex")}${SHIPMENT_RECEIPT_EXTENSIONS[file.mimetype] || ".bin"}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => SHIPMENT_RECEIPT_EXTENSIONS[file.mimetype]
    ? cb(null, true)
    : cb(Object.assign(new Error("Courier receipts must be JPG, PNG, WEBP or PDF files."), { status: 400 }), false),
}).single("receipt");
