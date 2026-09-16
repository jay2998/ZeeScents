import { Router } from "express";
import { ReviewController } from "./review.controller.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

// Admin
router.get("/admin/all", requireAuth, requireAdmin, ReviewController.adminList);
router.patch("/:id/status", requireAuth, requireAdmin, ReviewController.updateStatus);

// Public
router.get("/product/:productId", ReviewController.forProduct);

// Authenticated customer
router.post("/", requireAuth, ReviewController.create);
router.delete("/:id", requireAuth, ReviewController.remove);

export default router;
