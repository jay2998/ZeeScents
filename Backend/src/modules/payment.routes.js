import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";
import Stripe from "stripe";
import { config } from "../config/env.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_mock");
const router = Router();
router.use(requireAuth);

router.post("/:orderId/pay", async (req, res, next) => {
  try {
    const { orderId } = req.params;
    
    // Verify ownership
    const [orders] = await pool.query("SELECT * FROM orders WHERE id = ? AND user_id = ?", [orderId, req.user.id]);
    if (orders.length === 0) return res.status(404).json({ success: false, message: "Order not found" });

    // Mark as paid
    await pool.query("UPDATE payments SET status = 'paid' WHERE order_id = ?", [orderId]);
    await pool.query("UPDATE orders SET status = 'processing' WHERE id = ?", [orderId]);

    res.json({ success: true, message: "Payment successful" });
  } catch (error) { next(error); }
});

router.post("/create-payment-intent", async (req, res, next) => {
  try {
    const { amount } = req.body;
    
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Stripe expects cents
      currency: "usd",
      payment_method_types: ["card"],
    });

    res.json({ success: true, clientSecret: paymentIntent.client_secret });
  } catch (error) {
    next(error);
  }
});

export default router;
