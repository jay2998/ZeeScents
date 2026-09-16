import { Router } from "express";
import { DeliveryController } from "./delivery.controller.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.post("/:orderId/ship", DeliveryController.ship);
router.patch("/:orderId/deliver", DeliveryController.deliver);

export default router;
