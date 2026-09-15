import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";

const router = Router();
router.use(requireAuth);

router.post("/:orderId/ship", requireAdmin, async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { tracking_number, courier_name } = req.body;

    await pool.query("INSERT INTO shipments (order_id, tracking_number, courier_name, status) VALUES (?, ?, ?, 'in_transit')", [orderId, tracking_number, courier_name]);
    await pool.query("UPDATE orders SET status = 'shipped' WHERE id = ?", [orderId]);

    res.json({ success: true, message: "Order shipped" });
  } catch (error) { next(error); }
});

router.patch("/:orderId/deliver", requireAdmin, async (req, res, next) => {
  try {
    const { orderId } = req.params;
    await pool.query("UPDATE shipments SET status = 'delivered' WHERE order_id = ?", [orderId]);
    await pool.query("UPDATE orders SET status = 'delivered' WHERE id = ?", [orderId]);
    res.json({ success: true, message: "Order delivered" });
  } catch (error) { next(error); }
});

export default router;
