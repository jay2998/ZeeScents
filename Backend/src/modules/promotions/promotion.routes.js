import { Router } from "express";
import { PromotionController } from "./promotion.controller.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/", requireAuth, requireAdmin, PromotionController.create);
router.get("/", requireAuth, requireAdmin, PromotionController.list);
router.post("/validate", requireAuth, PromotionController.validate);
router.patch("/:id", requireAuth, requireAdmin, PromotionController.update);
router.delete("/:id", requireAuth, requireAdmin, PromotionController.remove);

export default router;
