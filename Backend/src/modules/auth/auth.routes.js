import { Router } from "express";
import rateLimit from "express-rate-limit";
import { AuthController } from "./auth.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const router = Router();
const signupVerificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many verification emails requested. Please try again in 15 minutes." },
});

router.post("/signup", AuthController.signup);
router.post("/signup/request-verification", signupVerificationLimiter, AuthController.requestSignupVerification);
router.post("/signup/verify", AuthController.verifySignupVerification);
router.post("/login", AuthController.login);
router.get("/me", requireAuth, AuthController.getMe);
router.post("/forgot-password", AuthController.forgotPassword);
router.post("/reset-password", AuthController.resetPassword);
router.get("/google", AuthController.googleStart);
router.get("/google/callback", AuthController.googleCallback);
router.post("/google/exchange", AuthController.googleExchange);

export default router;
