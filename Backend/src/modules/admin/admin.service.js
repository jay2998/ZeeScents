import pool from "../../config/db.js";

const SETTINGS_SECTIONS = ["store", "shipping", "tax", "notifications", "payment"];

export class AdminService {
  static async overview() {
    const [[orderStats]] = await pool.query(
      "SELECT COUNT(*) AS orderCount, COALESCE(SUM(total_amount), 0) AS revenue FROM orders WHERE status <> 'cancelled'"
    );
    const [[productStats]] = await pool.query(
      "SELECT COUNT(*) AS productCount, SUM(stock_quantity <= 5) AS lowStock FROM products WHERE status <> 'archived'"
    );
    const [[customerStats]] = await pool.query(
      "SELECT COUNT(*) AS customerCount FROM users WHERE role = 'customer'"
    );
    return { ...orderStats, ...productStats, ...customerStats };
  }

  static async getSettings() {
    const [rows] = await pool.query("SELECT setting_key, setting_value FROM store_settings");
    return Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value]));
  }

  // Public, unauthenticated subset of store settings — safe to expose to the
  // storefront (e.g. the Contact page's "Visit Us" details) since it only
  // ever returns the "store" section, never shipping/tax/notifications.
  static async getPublicStoreInfo() {
    const [rows] = await pool.query(
      "SELECT setting_value FROM store_settings WHERE setting_key = 'store'"
    );
    const raw = rows[0]?.setting_value;
    const store = typeof raw === "string" ? JSON.parse(raw) : raw || {};
    return {
      name: store.name || "",
      supportEmail: store.supportEmail || "",
      phone: store.phone || "",
      address: store.address || "",
    };
  }

  static async updateSettings(section, values) {
    if (!SETTINGS_SECTIONS.includes(section)) {
      const err = new Error("Invalid settings section");
      err.status = 400;
      throw err;
    }
    await pool.query(
      "INSERT INTO store_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [section, JSON.stringify(values)]
    );
    return values;
  }

  // Sales trend for the last N days — used by the dashboard revenue chart.
  static async salesTrend(days = 30) {
    const [rows] = await pool.query(
      `SELECT DATE(created_at) AS date, COALESCE(SUM(total_amount), 0) AS revenue, COUNT(*) AS orders
       FROM orders
       WHERE status <> 'cancelled' AND created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      [days]
    );
    return rows;
  }

  static async topProducts(limit = 5) {
    const [rows] = await pool.query(
      `SELECT p.id, p.name, p.image_url, SUM(oi.quantity) AS units_sold, SUM(oi.quantity * oi.price_at_purchase) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
       JOIN products p ON p.id = oi.product_id
       GROUP BY p.id
       ORDER BY units_sold DESC
       LIMIT ?`,
      [limit]
    );
    return rows;
  }
}
