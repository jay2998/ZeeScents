import { Router } from "express";
import { ProductController } from "./product.controller.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { upload } from "../../config/multer.js";

const router = Router();

// ========================================
// PUBLIC ROUTES
// ========================================
router.get("/", ProductController.getPublicProducts);

// ========================================
// ADMIN ROUTES
// ========================================
router.get("/admin/all", requireAuth, requireAdmin, ProductController.getAllAdminProducts);
router.post("/", requireAuth, requireAdmin, upload.array("images", 5), ProductController.create);
router.put("/:id", requireAuth, requireAdmin, upload.array("images", 5), ProductController.update);
router.delete("/:id", requireAuth, requireAdmin, ProductController.delete);

// ========================================
// DYNAMIC PUBLIC SLUG ROUTE (MUST BE LAST)
// ========================================
router.get("/:slug", ProductController.getProductBySlug);

export default router;