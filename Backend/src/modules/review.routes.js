import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";

const router = Router();

// Public: Get reviews for a product
router.get("/product/:productId", async (req, res, next) => {
  try {
    const [reviews] = await pool.query(`
      SELECT r.id, r.rating, r.comment, r.created_at, u.first_name, u.last_name
      FROM reviews r JOIN users u ON r.user_id = u.id
      WHERE r.product_id = ?
      ORDER BY r.created_at DESC
    `, [req.params.productId]);

    const [avg] = await pool.query(
      "SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews FROM reviews WHERE product_id = ?", [req.params.productId]
    );

    res.json({
      success: true,
      data: reviews,
      summary: { avg_rating: parseFloat(avg[0].avg_rating || 0).toFixed(1), total_reviews: avg[0].total_reviews }
    });
  } catch (error) { next(error); }
});

// Auth: Create a review (must have purchased the product)
router.post("/", requireAuth, async (req, res, next) => {
  try {
    const { product_id, rating, comment } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }

    // Check if user purchased this product
    const [purchased] = await pool.query(`
      SELECT oi.id FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'cancelled'
      LIMIT 1
    `, [req.user.id, product_id]);

    if (purchased.length === 0) {
      return res.status(403).json({ success: false, message: "You can only review products you have purchased" });
    }

    const [result] = await pool.query(
      "INSERT INTO reviews (user_id, product_id, rating, comment) VALUES (?, ?, ?, ?)",
      [req.user.id, product_id, rating, comment]
    );

    res.status(201).json({ success: true, id: result.insertId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(400).json({ success: false, message: "You have already reviewed this product" });
    }
    next(error);
  }
});

// Auth: Delete own review (admin can delete any)
router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    if (req.user.role === "admin") {
      await pool.query("DELETE FROM reviews WHERE id = ?", [req.params.id]);
    } else {
      await pool.query("DELETE FROM reviews WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
    }
    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
