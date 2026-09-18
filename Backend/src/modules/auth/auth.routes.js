import { Router } from "express";
import { AuthController } from "./auth.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/signup", AuthController.signup);
router.post("/login", AuthController.login);
router.get("/me", requireAuth, AuthController.getMe);
router.post("/forgot-password", AuthController.forgotPassword);
router.post("/reset-password", AuthController.resetPassword);
router.get("/google", AuthController.googleStart);
router.get("/google/callback", AuthController.googleCallback);
router.post("/google/exchange", AuthController.googleExchange);

export default router;
