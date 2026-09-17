import pool from "../../config/db.js";
import crypto from "crypto";
import { sendOrderConfirmationEmail } from "../../utils/email.js";
import { CartService } from "../cart/cart.service.js";

const customerOrder = (order, items = []) => ({
  ...order,
  date: order.created_at,
  total: Number(order.total_amount),
  status: String(order.status || "pending").replace(/^\w/, (l) => l.toUpperCase()),
  address: typeof order.shipping_address === "string" ? JSON.parse(order.shipping_address) : order.shipping_address,
  items: items.map((item) => ({
    id: item.id,
    productId: item.product_id,
    title: item.name,
    name: item.name,
    image: item.image_url,
    image_url: item.image_url,
    price: Number(item.price_at_purchase),
    quantity: item.quantity,
  })),
});

export class OrderService {
  // ─── Checkout ───────────────────────────────────────────────────────────────
  static async checkout({ email, shipping_address, payment_method = "cod", promo_code, guestToken, userId }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) throw Object.assign(new Error("A valid email address is required"), { status: 400 });
    if (!guestToken || guestToken.length > 100) throw Object.assign(new Error("A guest cart token is required"), { status: 400 });
    if (!shipping_address || typeof shipping_address !== "object") throw Object.assign(new Error("Shipping address is required"), { status: 400 });
    if (!["cod", "jazzcash", "easypaisa"].includes(payment_method)) throw Object.assign(new Error("Choose JazzCash, Easypaisa, or cash on delivery"), { status: 400 });

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Logged-in shoppers have their cart keyed by user_id, not guest_token
      // (see CartService.getCartId) — look it up the same way here, or a
      // signed-in user's non-empty cart would look empty to checkout.
      const cartId = await CartService.getCartId(guestToken, userId);

      const [items] = await connection.query(`
        SELECT ci.product_id, ci.quantity, p.price, p.stock_quantity, p.name
        FROM cart_items ci JOIN products p ON ci.product_id = p.id
        WHERE ci.cart_id = ? FOR UPDATE
      `, [cartId]);
      if (items.length === 0) throw Object.assign(new Error("Cart is empty"), { status: 400 });

      let subtotal = 0;
      for (const item of items) {
        if (item.stock_quantity < item.quantity) {
          throw Object.assign(new Error(`Not enough stock for "${item.name}" (available: ${item.stock_quantity})`), { status: 400 });
        }
        subtotal += parseFloat(item.price) * item.quantity;
      }

      const taxAmount = 0;
      // Shipping is server-computed from the admin-configurable settings
      // (never trusted from the client) so the flat rate and free-shipping
      // threshold set in the admin panel are actually honoured at checkout.
      const [[shippingSettingRow]] = await connection.query(
        "SELECT setting_value FROM store_settings WHERE setting_key = 'shipping'"
      );
      const rawShipping = shippingSettingRow?.setting_value;
      const shippingSettings = typeof rawShipping === "string" ? JSON.parse(rawShipping) : rawShipping || {};
      const flatRate = Number(shippingSettings.flatRate ?? 200);
      const freeThreshold = Number(shippingSettings.freeThreshold ?? 0);
      const shippingCost = freeThreshold > 0 && subtotal >= freeThreshold ? 0 : flatRate;
      let discountAmount = 0;
      let appliedPromo = null;

      if (promo_code) {
        const [promos] = await connection.query(
          "SELECT * FROM promotions WHERE code = ? AND is_active = TRUE FOR UPDATE",
          [promo_code.toUpperCase()]
        );
        if (promos.length > 0) {
          const promo = promos[0];
          const now = new Date();
          const valid =
            (!promo.expires_at || new Date(promo.expires_at) > now) &&
            (!promo.max_uses || promo.used_count < promo.max_uses) &&
            subtotal >= parseFloat(promo.min_order_amount);
          if (valid) {
            discountAmount = promo.discount_type === "percentage"
              ? (subtotal * parseFloat(promo.discount_value)) / 100
              : parseFloat(promo.discount_value);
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
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
        [userId || null, normalizedEmail, totalAmount, subtotal, taxAmount, shippingCost, discountAmount, appliedPromo, JSON.stringify(shipping_address)]
      );
      const orderId = orderRes.insertId;

      for (const item of items) {
        await connection.query(
          "INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, ?, ?)",
          [orderId, item.product_id, item.quantity, item.price]
        );
      }

      const paymentToken = payment_method === "cod" ? null : crypto.randomBytes(32).toString("hex");
      const [paymentResult] = await connection.query(
        "INSERT INTO payments (order_id, amount, method, status, payment_token) VALUES (?, ?, ?, 'pending', ?)",
        [orderId, totalAmount, payment_method, paymentToken]
      );

      await connection.query("DELETE FROM cart_items WHERE cart_id = ?", [cartId]);
      await connection.commit();

      sendOrderConfirmationEmail(normalizedEmail, orderId, totalAmount);

      return {
        orderId,
        payment: { id: paymentResult.insertId, method: payment_method, token: paymentToken },
        summary: { subtotal, tax: taxAmount, shipping: shippingCost, discount: discountAmount, total: totalAmount, promo: appliedPromo },
      };
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // ─── Customer order list ─────────────────────────────────────────────────────
  static async listForUser(userId) {
    const [orders] = await pool.query("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC", [userId]);
    if (!orders.length) return [];
    const ids = orders.map((o) => o.id);
    const [items] = await pool.query(
      `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.price_at_purchase, p.name, p.image_url
       FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id IN (?)`,
      [ids]
    );
    return orders.map((o) => customerOrder(o, items.filter((i) => i.order_id === o.id)));
  }

  // ─── Single order (customer) ─────────────────────────────────────────────────
  static async getForUser(orderId, userId) {
    const [orders] = await pool.query("SELECT * FROM orders WHERE id = ? AND user_id = ?", [orderId, userId]);
    if (!orders.length) throw Object.assign(new Error("Order not found"), { status: 404 });
    const [items] = await pool.query(
      "SELECT oi.*, p.name, p.slug, p.image_url FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?",
      [orderId]
    );
    const [payments] = await pool.query("SELECT * FROM payments WHERE order_id = ?", [orderId]);
    const [shipments] = await pool.query("SELECT * FROM shipments WHERE order_id = ?", [orderId]);
    return { ...customerOrder(orders[0], items), payment: payments[0] || null, shipment: shipments[0] || null };
  }

  // ─── Cancel order ────────────────────────────────────────────────────────────
  static async cancel(orderId, userId) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [orders] = await connection.query("SELECT * FROM orders WHERE id = ? AND user_id = ? FOR UPDATE", [orderId, userId]);
      if (!orders.length) throw Object.assign(new Error("Order not found"), { status: 404 });
      if (orders[0].status !== "pending") throw Object.assign(new Error("Only pending orders can be cancelled"), { status: 400 });

      const [items] = await connection.query("SELECT product_id, quantity FROM order_items WHERE order_id = ?", [orderId]);
      for (const item of items) {
        await connection.query("UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?", [item.quantity, item.product_id]);
      }
      if (orders[0].promo_code) {
        await connection.query("UPDATE promotions SET used_count = GREATEST(used_count - 1, 0) WHERE code = ?", [orders[0].promo_code]);
      }
      await connection.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [orderId]);
      await connection.query("UPDATE payments SET status = 'refunded' WHERE order_id = ?", [orderId]);
      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // ─── Admin: all orders ────────────────────────────────────────────────────────
  static async adminList() {
    const [orders] = await pool.query(`
      SELECT o.*, COALESCE(o.email, u.email) AS email, u.first_name, u.last_name,
             COUNT(oi.id) AS item_count, MAX(p.method) AS payment_method
      FROM orders o LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN payments p ON p.order_id = o.id
      GROUP BY o.id ORDER BY o.created_at DESC
    `);
    return orders;
  }

  // ─── Admin: order items ───────────────────────────────────────────────────────
  static async adminGetItems(orderId) {
    const [items] = await pool.query(
      `SELECT oi.id, oi.quantity AS qty, oi.price_at_purchase AS price, p.name, p.image_url
       FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
      [orderId]
    );
    return items;
  }

  // ─── Admin: update status ────────────────────────────────────────────────────
  static async updateStatus(orderId, status) {
    const validStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
    if (!validStatuses.includes(status)) throw Object.assign(new Error("Invalid status"), { status: 400 });
    await pool.query("UPDATE orders SET status = ? WHERE id = ?", [status, orderId]);
  }
}