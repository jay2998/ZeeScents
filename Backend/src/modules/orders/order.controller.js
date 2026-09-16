import { OrderService } from "./order.service.js";
import { sendSuccess } from "../../utils/response.js";

const getGuestToken = (req) => String(req.get("X-Guest-Cart") || "").trim();

export class OrderController {
  static async checkout(req, res, next) {
    try {
      const result = await OrderService.checkout({
        ...req.body,
        guestToken: getGuestToken(req),
        userId: req.user?.id,
      });
      return res.json({ success: true, ...result });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  static async list(req, res, next) {
    try {
      const data = await OrderService.listForUser(req.user.id);
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }

  static async getOne(req, res, next) {
    try {
      const data = await OrderService.getForUser(req.params.id, req.user.id);
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }

  static async cancel(req, res, next) {
    try {
      await OrderService.cancel(req.params.id, req.user.id);
      return res.json({ success: true, message: "Order cancelled and inventory restored" });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  static async adminList(req, res, next) {
    try {
      const data = await OrderService.adminList();
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }

  static async adminGetItems(req, res, next) {
    try {
      const data = await OrderService.adminGetItems(req.params.id);
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }

  static async updateStatus(req, res, next) {
    try {
      await OrderService.updateStatus(req.params.id, req.body.status);
      return res.json({ success: true });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }
}
