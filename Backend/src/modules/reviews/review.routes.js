import { Router } from "express";
import { ReviewController } from "./review.controller.js";
import { requireAuth, requireAdmin, requireCustomer } from "../../middleware/auth.middleware.js";
import { reviewScreenshotUpload } from "../../config/multer.js";
import rateLimit from "express-rate-limit";

const router = Router();
const guestReviewLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });

// Admin
router.get("/admin/all", requireAuth, requireAdmin, ReviewController.adminList);
router.post("/admin", requireAuth, requireAdmin, reviewScreenshotUpload, ReviewController.adminCreate);
router.get("/admin/:id/screenshot", requireAuth, requireAdmin, ReviewController.adminScreenshot);
router.patch("/:id/status", requireAuth, requireAdmin, ReviewController.updateStatus);
router.delete("/admin/:id", requireAuth, requireAdmin, ReviewController.remove);

// Public
router.get("/featured", ReviewController.featured);
router.get("/product/:productId", ReviewController.forProduct);
router.post("/guest", guestReviewLimiter, ReviewController.createGuest);

// Authenticated customer
router.post("/", requireAuth, requireCustomer, ReviewController.create);
router.delete("/:id", requireAuth, requireCustomer, ReviewController.remove);

export default router;
