import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";
import { sendOrderConfirmationEmail } from "../utils/email.js";

const router = Router();

router.post("/checkout", async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { email, shipping_address, payment_method, promo_code } = req.body;
    const guestToken = String(req.get("X-Guest-Cart") || "").trim();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) throw new Error("A valid email address is required");
    if (!guestToken || guestToken.length > 100) throw new Error("A guest cart token is required");
    if (!shipping_address || typeof shipping_address !== "object") throw new Error("Shipping address is required");

    await connection.beginTransaction();

    const [carts] = await connection.query("SELECT id FROM carts WHERE guest_token = ?", [guestToken]);
    if (carts.length === 0) throw new Error("Cart is empty");
    const cartId = carts[0].id;

    const [items] = await connection.query(`
      SELECT ci.product_id, ci.quantity, p.price, p.stock_quantity, p.name
      FROM cart_items ci JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = ? FOR UPDATE
    `, [cartId]);

    if (items.length === 0) throw new Error("Cart is empty");

    let subtotal = 0;
    for (const item of items) {
      if (item.stock_quantity < item.quantity) {
        throw new Error(`Not enough stock for "${item.name}" (available: ${item.stock_quantity})`);
      }
      subtotal += parseFloat(item.price) * item.quantity;
    }

    let taxAmount = 0;
    const [taxRules] = await connection.query("SELECT rate FROM tax_rules WHERE is_active = TRUE");
    for (const rule of taxRules) {
      taxAmount += (subtotal * parseFloat(rule.rate)) / 100;
    }
    taxAmount = parseFloat(taxAmount.toFixed(2));

    let shippingCost = 0;
    const [shippingRules] = await connection.query("SELECT base_cost, free_above FROM shipping_rules WHERE is_active = TRUE LIMIT 1");
    if (shippingRules.length > 0) {
      const rule = shippingRules[0];
      if (rule.free_above && subtotal >= parseFloat(rule.free_above)) {
        shippingCost = 0;
      } else {
        shippingCost = parseFloat(rule.base_cost);
      }
    }

    let discountAmount = 0;
    let appliedPromo = null;
    if (promo_code) {
      const [promos] = await connection.query("SELECT * FROM promotions WHERE code = ? AND is_active = TRUE FOR UPDATE", [promo_code.toUpperCase()]);
      if (promos.length > 0) {
        const promo = promos[0];
        const now = new Date();
        const valid = (!promo.expires_at || new Date(promo.expires_at) > now)
                   && (!promo.max_uses || promo.used_count < promo.max_uses)
                   && subtotal >= parseFloat(promo.min_order_amount);
        if (valid) {
          if (promo.discount_type === "percentage") {
            discountAmount = (subtotal * parseFloat(promo.discount_value)) / 100;
          } else {
            discountAmount = parseFloat(promo.discount_value);
          }
          discountAmount = Math.min(parseFloat(discountAmount.toFixed(2)), subtotal);
          appliedPromo = promo.code;
          await connection.query("UPDATE promotions SET used_count = used_count + 1 WHERE id = ?", [promo.id]);
        }
      }
    }

    const totalAmount = parseFloat((subtotal + taxAmount + shippingCost - discountAmount).toFixed(2));

    for (const item of items) {
      await connection.query("UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?", [item.quantity, item.product_id]);
    }

    const [orderRes] = await connection.query(
      `INSERT INTO orders (user_id, email, total_amount, subtotal, tax_amount, shipping_cost, discount_amount, promo_code, status, shipping_address)
       VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [normalizedEmail, totalAmount, subtotal, taxAmount, shippingCost, discountAmount, appliedPromo, JSON.stringify(shipping_address)]
    );
    const orderId = orderRes.insertId;

    for (const item of items) {
      await connection.query(
        "INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, ?, ?)",
        [orderId, item.product_id, item.quantity, item.price]
      );
    }

    await connection.query(
      "INSERT INTO payments (order_id, amount, method, status) VALUES (?, ?, ?, 'pending')",
      [orderId, totalAmount, payment_method || 'cod']
    );

    await connection.query("DELETE FROM cart_items WHERE cart_id = ?", [cartId]);

    await connection.commit();
    sendOrderConfirmationEmail(normalizedEmail, orderId, totalAmount);
    
    res.json({
      success: true,
      orderId,
      summary: { subtotal, tax: taxAmount, shipping: shippingCost, discount: discountAmount, total: totalAmount, promo: appliedPromo }
    });
  } catch (error) {
    if (connection) await connection.rollback();
    res.status(400).json({ success: false, message: error.message });
  } finally {
    connection?.release();
  }
});

// Account order history and operational admin endpoints remain protected.
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const [orders] = await pool.query("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC", [req.user.id]);
    res.json({ success: true, data: orders });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const [orders] = await pool.query("SELECT * FROM orders WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
    if (orders.length === 0) return res.status(404).json({ success: false, message: "Order not found" });

    const [items] = await pool.query(`
      SELECT oi.*, p.name, p.slug, p.image_url
      FROM order_items oi JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `, [req.params.id]);

    const [payments] = await pool.query("SELECT * FROM payments WHERE order_id = ?", [req.params.id]);
    const [shipments] = await pool.query("SELECT * FROM shipments WHERE order_id = ?", [req.params.id]);

    res.json({ success: true, data: { ...orders[0], items, payment: payments[0] || null, shipment: shipments[0] || null } });
  } catch (error) { next(error); }
});

router.patch("/:id/cancel", async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [orders] = await connection.query("SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE", [req.params.id, req.user.id]);
    if (orders.length === 0) throw new Error("Order not found");
    if (orders[0].status !== "pending") throw new Error("Only pending orders can be cancelled");

    const [items] = await connection.query("SELECT product_id, quantity FROM order_items WHERE order_id = ?", [req.params.id]);
    for (const item of items) {
      await connection.query("UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?", [item.quantity, item.product_id]);
    }

    if (orders[0].promo_code) {
      await connection.query("UPDATE promotions SET used_count = GREATEST(used_count - 1, 0) WHERE code = ?", [orders[0].promo_code]);
    }

    await connection.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [req.params.id]);
    await connection.query("UPDATE payments SET status = 'refunded' WHERE order_id = ?", [req.params.id]);

    await connection.commit();
    res.json({ success: true, message: "Order cancelled and inventory restored" });
  } catch (error) {
    if (connection) await connection.rollback();
    res.status(400).json({ success: false, message: error.message });
  } finally {
    connection?.release();
  }
});

router.get("/admin/all", requireAdmin, async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const offset = (pageNum - 1) * limitNum;

    let where = [];
    let params = [];
    if (status) { where.push("o.status = ?"); params.push(status); }
    const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const [countResult] = await pool.query(`SELECT COUNT(*) as total FROM orders o ${whereClause}`, params);
    const [orders] = await pool.query(`
      SELECT o.*, COALESCE(o.email, u.email) AS email, u.first_name, u.last_name
      FROM orders o LEFT JOIN users u ON o.user_id = u.id
      ${whereClause}
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, limitNum, offset]);

    res.json({ success: true, data: orders, pagination: { page: pageNum, limit: limitNum, total: countResult[0].total, totalPages: Math.ceil(countResult[0].total / limitNum) } });
  } catch (error) { next(error); }
});

router.patch("/:id/status", requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body;
    const validStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    await pool.query("UPDATE orders SET status = ? WHERE id = ?", [status, req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
