import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { upload } from "../../config/multer.js";

const router = Router();

router.get("/accounts", PaymentController.getAccounts);
router.post("/:orderId/submit-proof", upload.single("receipt"), PaymentController.submitProof);

router.get("/admin/all", requireAuth, requireAdmin, PaymentController.adminList);
router.patch("/admin/:id/verify", requireAuth, requireAdmin, PaymentController.adminVerify);

export default router;
