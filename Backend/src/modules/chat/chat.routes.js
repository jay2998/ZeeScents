import { Router } from "express";
import rateLimit from "express-rate-limit";
import { ChatController } from "./chat.controller.js";

const router = Router();
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { reply: "Please wait a moment before sending another message." },
});

router.post("/", chatLimiter, ChatController.reply);

export default router;
