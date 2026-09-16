import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/:orderId/initiate", PaymentController.initiate);
router.post("/callbacks/:provider", PaymentController.callback);
router.get("/admin/all", requireAuth, requireAdmin, PaymentController.adminList);

export default router;
