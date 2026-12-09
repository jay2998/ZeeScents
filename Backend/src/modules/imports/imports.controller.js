import { ImportService } from "./imports.service.js";
import { sendSuccess } from "../../utils/response.js";

export class ImportsController {
  static async importCustomersCsv(req, res, next) {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: "No CSV file uploaded." });
      }
      const data = await ImportService.importCustomersCsv({
        filePath: req.file.path,
        filename: req.file.originalname,
        clearBlanks: req.body.clear_blanks === "true",
        confirm: req.body.confirm === "true",
        adminId: req.user.id,
        adminEmail: req.user.email,
      });
      return sendSuccess(res, data);
    } catch (err) {
      // Multer may have left the file behind on validation errors.
      if (req.file?.path) {
        try { require("fs").unlinkSync(req.file.path); } catch { /* already removed */ }
      }
      return res.status(err.status || 400).json({ success: false, message: err.message });
    }
  }
}
