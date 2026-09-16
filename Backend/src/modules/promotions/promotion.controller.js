import { PromotionService } from "./promotion.service.js";
import { sendSuccess, sendCreated } from "../../utils/response.js";

export class PromotionController {
  static async create(req, res, next) {
    try {
      const id = await PromotionService.create(req.body);
      return sendCreated(res, { insertId: id });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  static async list(req, res, next) {
    try {
      const data = await PromotionService.list();
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }

  static async validate(req, res, next) {
    try {
      const result = await PromotionService.validate(req.body);
      return res.json({ success: true, ...result });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  static async update(req, res, next) {
    try {
      await PromotionService.update(req.params.id, req.body);
      return res.json({ success: true });
    } catch (err) { next(err); }
  }

  static async remove(req, res, next) {
    try {
      await PromotionService.remove(req.params.id);
      return res.json({ success: true });
    } catch (err) { next(err); }
  }
}
