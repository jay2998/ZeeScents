import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";

const router = Router();

// Admin: Create promotion
router.post("/", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { code, discount_type, discount_value, min_order_amount, max_uses, expires_at } = req.body;
    const [result] = await pool.query(
      "INSERT INTO promotions (code, discount_type, discount_value, min_order_amount, max_uses, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
      [code.toUpperCase(), discount_type || 'percentage', discount_value, min_order_amount || 0, max_uses || null, expires_at || null]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(400).json({ success: false, message: "Promo code already exists" });
    next(error);
  }
});

// Admin: List all promotions
router.get("/", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const [promos] = await pool.query("SELECT * FROM promotions ORDER BY created_at DESC");
    res.json({ success: true, data: promos });
  } catch (error) { next(error); }
});

// Auth: Validate a promo code
router.post("/validate", requireAuth, async (req, res, next) => {
  try {
    const { code, order_total } = req.body;
    const [promos] = await pool.query("SELECT * FROM promotions WHERE code = ? AND is_active = TRUE", [code.toUpperCase()]);

    if (promos.length === 0) return res.status(404).json({ success: false, message: "Invalid promo code" });

    const promo = promos[0];

    if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
      return res.status(400).json({ success: false, message: "Promo code has expired" });
    }

    if (promo.max_uses && promo.used_count >= promo.max_uses) {
      return res.status(400).json({ success: false, message: "Promo code usage limit reached" });
    }

    if (order_total < promo.min_order_amount) {
      return res.status(400).json({ success: false, message: `Minimum order amount is ${promo.min_order_amount}` });
    }

    let discount = 0;
    if (promo.discount_type === "percentage") {
      discount = (order_total * promo.discount_value) / 100;
    } else {
      discount = promo.discount_value;
    }
    discount = Math.min(discount, order_total);

    res.json({ success: true, discount, promo_code: promo.code, discount_type: promo.discount_type, discount_value: promo.discount_value });
  } catch (error) { next(error); }
});

// Admin: Update promotion
router.patch("/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { is_active, discount_value, min_order_amount, max_uses, expires_at } = req.body;
    await pool.query(
      "UPDATE promotions SET is_active=COALESCE(?,is_active), discount_value=COALESCE(?,discount_value), min_order_amount=COALESCE(?,min_order_amount), max_uses=COALESCE(?,max_uses), expires_at=COALESCE(?,expires_at) WHERE id=?",
      [is_active, discount_value, min_order_amount, max_uses, expires_at, req.params.id]
    );
    res.json({ success: true });
  } catch (error) { next(error); }
});

// Admin: Delete promotion
router.delete("/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await pool.query("DELETE FROM promotions WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
