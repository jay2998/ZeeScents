import { PaymentService } from "./payment.service.js";
import { sendSuccess } from "../../utils/response.js";

export class PaymentController {
  static async initiate(req, res, next) {
    try {
      const result = await PaymentService.initiate(req.params.orderId, req.body.payment_token);
      return sendSuccess(res, result);
    } catch (err) {
      res.status(err.status || 500).json({ success: false, message: err.message });
    }
  }

  static async callback(req, res, next) {
    try {
      await PaymentService.handleCallback(req.params.provider, req.body);
      return res.json({ success: true });
    } catch (err) { next(err); }
  }

  static async adminList(req, res, next) {
    try {
      const data = await PaymentService.adminList();
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }
}
