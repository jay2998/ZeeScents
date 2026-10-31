import { Router } from "express";
import { FulfillmentService } from "./fulfillment.service.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { sendSuccess } from "../../utils/response.js";
import { shipmentReceiptUpload } from "../../config/multer.js";
import fs from "fs";

const router = Router();
router.use(requireAuth, requireAdmin);

const handle = (work) => async (req, res, next) => {
  try {
    return sendSuccess(res, await work(req));
  } catch (err) {
    if (req.file?.path) { try { fs.unlinkSync(req.file.path); } catch { /* already removed */ } }
    next(err);
  }
};

const receiveReceipt = (req, res, next) => shipmentReceiptUpload(req, res, (err) => {
  if (err) return res.status(err.status || 400).json({ success: false, message: err.message || "Receipt upload failed." });
  next();
});

router.get("/:orderId", handle((req) => FulfillmentService.detail(Number(req.params.orderId))));
router.get("/:orderId/receipt", async (req, res, next) => {
  try { return res.sendFile(await FulfillmentService.receiptPath(Number(req.params.orderId))); }
  catch (err) { next(err); }
});
router.post("/:orderId/fulfill", receiveReceipt, handle((req) => FulfillmentService.fulfill(Number(req.params.orderId), req.body, req.file)));
router.patch("/:orderId/tracking", handle((req) => FulfillmentService.updateTracking(Number(req.params.orderId), req.body)));
router.patch("/:orderId/delivered", handle((req) => FulfillmentService.markDelivered(Number(req.params.orderId))));
router.patch("/:orderId/returned-to-sender", handle((req) => FulfillmentService.markReturnedToSender(Number(req.params.orderId), req.body)));

export default router;
