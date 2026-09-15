import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";

const router = Router();
router.use(requireAuth, requireAdmin);

// List all customers with search + pagination
router.get("/", async (req, res, next) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const offset = (pageNum - 1) * limitNum;

    let where = ["u.role = 'customer'"];
    let params = [];

    if (search) {
      where.push("(u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ? OR cp.phone LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = where.join(" AND ");

    const [countResult] = await pool.query(
      `SELECT COUNT(*) as total FROM users u LEFT JOIN customer_profiles cp ON u.id = cp.user_id WHERE ${whereClause}`, params
    );

    const [customers] = await pool.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.status, u.created_at,
             cp.phone, cp.city, cp.country,
             COUNT(DISTINCT o.id) as order_count,
             COALESCE(SUM(o.total_amount), 0) as total_spent
      FROM users u
      LEFT JOIN customer_profiles cp ON u.id = cp.user_id
      LEFT JOIN orders o ON u.id = o.user_id
      WHERE ${whereClause}
      GROUP BY u.id
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, limitNum, offset]);

    res.json({
      success: true,
      data: customers,
      pagination: { page: pageNum, limit: limitNum, total: countResult[0].total, totalPages: Math.ceil(countResult[0].total / limitNum) }
    });
  } catch (error) { next(error); }
});

// Get single customer detail
router.get("/:id", async (req, res, next) => {
  try {
    const [users] = await pool.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.status, u.created_at,
             cp.phone, cp.default_shipping_address, cp.default_billing_address, cp.city, cp.state, cp.zip_code, cp.country, cp.notes
      FROM users u
      LEFT JOIN customer_profiles cp ON u.id = cp.user_id
      WHERE u.id = ?
    `, [req.params.id]);
    if (users.length === 0) return res.status(404).json({ success: false, message: "Customer not found" });

    const [orderStats] = await pool.query(
      "SELECT COUNT(*) as order_count, COALESCE(SUM(total_amount), 0) as total_spent FROM orders WHERE user_id = ?", [req.params.id]
    );

    res.json({ success: true, data: { ...users[0], ...orderStats[0] } });
  } catch (error) { next(error); }
});

// Get customer orders
router.get("/:id/orders", async (req, res, next) => {
  try {
    const [orders] = await pool.query("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC", [req.params.id]);
    res.json({ success: true, data: orders });
  } catch (error) { next(error); }
});

// Upsert customer profile
router.patch("/:id/profile", async (req, res, next) => {
  try {
    const { phone, default_shipping_address, default_billing_address, city, state, zip_code, country, notes } = req.body;
    const [existing] = await pool.query("SELECT id FROM customer_profiles WHERE user_id = ?", [req.params.id]);

    if (existing.length > 0) {
      await pool.query(`
        UPDATE customer_profiles SET phone=?, default_shipping_address=?, default_billing_address=?, city=?, state=?, zip_code=?, country=?, notes=?
        WHERE user_id=?
      `, [phone, default_shipping_address, default_billing_address, city, state, zip_code, country, notes, req.params.id]);
    } else {
      await pool.query(`
        INSERT INTO customer_profiles (user_id, phone, default_shipping_address, default_billing_address, city, state, zip_code, country, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [req.params.id, phone, default_shipping_address, default_billing_address, city, state, zip_code, country, notes]);
    }

    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
