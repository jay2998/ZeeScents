import { ChatService } from "./chat.service.js";

export class ChatController {
  static async reply(req, res) {
    try {
      const result = await ChatService.reply(req.body);
      return res.json(result);
    } catch (error) {
      return res.status(error.status || 500).json({
        reply: error.status ? error.message : "Chat is temporarily unavailable. Please try again shortly.",
      });
    }
  }
}
