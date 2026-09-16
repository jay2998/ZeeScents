import { PaymentService } from "./payment.service.js";
import { sendSuccess } from "../../utils/response.js";

export class PaymentController {
  static async getAccounts(req, res, next) {
    try {
      const data = await PaymentService.getAccounts();
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }

  static async submitProof(req, res, next) {
    try {
      const receiptPath = req.file ? `/uploads/${req.file.filename}` : null;
      const result = await PaymentService.submitProof(req.params.orderId, req.body.payment_token, {
        transactionId: req.body.transaction_id,
        receiptPath,
      });
      return sendSuccess(res, result);
    } catch (err) {
      res.status(err.status || 500).json({ success: false, message: err.message });
    }
  }

  static async adminVerify(req, res, next) {
    try {
      const result = await PaymentService.adminVerify(req.params.id, !!req.body.approve);
      return sendSuccess(res, result);
    } catch (err) {
      res.status(err.status || 500).json({ success: false, message: err.message });
    }
  }

  static async adminList(req, res, next) {
    try {
      const data = await PaymentService.adminList();
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }
}
