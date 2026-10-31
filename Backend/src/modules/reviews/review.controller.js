import { ReviewService } from "./review.service.js";
import { sendSuccess, sendCreated } from "../../utils/response.js";
import fs from "fs";
import path from "path";

export class ReviewController {
  static async adminCreate(req, res, next) {
    try {
      const id = await ReviewService.createAdmin({ ...req.body, screenshot_path: req.file?.filename || null });
      return sendCreated(res, { id });
    } catch (err) {
      if (req.file) fs.promises.unlink(path.join(process.cwd(), "private_uploads", "reviews", req.file.filename)).catch(() => {});
      next(err);
    }
  }

  static async featured(req, res, next) {
    try { return sendSuccess(res, await ReviewService.featured(req.query.limit)); }
    catch (err) { next(err); }
  }

  static async adminScreenshot(req, res, next) {
    try { return res.sendFile(await ReviewService.screenshotPath(req.params.id)); }
    catch (err) { next(err); }
  }

  static async adminList(req, res, next) {
    try {
      const data = await ReviewService.adminList();
      return sendSuccess(res, data);
    } catch (err) { next(err); }
  }

  static async updateStatus(req, res, next) {
    try {
      await ReviewService.updateStatus(req.params.id, req.body.status);
      return res.json({ success: true });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  static async forProduct(req, res, next) {
    try {
      const { reviews, summary } = await ReviewService.forProduct(req.params.productId);
      return res.json({ success: true, data: reviews, summary });
    } catch (err) { next(err); }
  }

  static async create(req, res, next) {
    try {
      const id = await ReviewService.create(req.user.id, req.body);
      return sendCreated(res, { insertId: id });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  static async createGuest(req, res, next) {
    try {
      const id = await ReviewService.createGuest(req.body);
      return sendCreated(res, { insertId: id, message: "Your review has been submitted and is awaiting approval." });
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }

  static async remove(req, res, next) {
    try {
      await ReviewService.remove(req.params.id, req.user);
      return res.json({ success: true });
    } catch (err) { next(err); }
  }
}
