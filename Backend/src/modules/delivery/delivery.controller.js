import { DeliveryService } from "./delivery.service.js";

export class DeliveryController {
  static async ship(req, res, next) {
    try {
      await DeliveryService.ship(req.params.orderId, req.body);
      res.json({ success: true, message: "Order shipped" });
    } catch (err) { next(err); }
  }

  static async deliver(req, res, next) {
    try {
      await DeliveryService.deliver(req.params.orderId);
      res.json({ success: true, message: "Order delivered" });
    } catch (err) { next(err); }
  }
}
