import { Router } from "express";
import { ImportsController } from "./imports.controller.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { csvUpload } from "../../config/multer.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.post("/customers/csv", csvUpload.single("file"), ImportsController.importCustomersCsv);

export default router;
