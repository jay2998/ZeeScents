import pool from "../../config/db.js";

export class DeliveryService {
  static async ship(orderId, { tracking_number, courier_name }) {
    await pool.query(
      "INSERT INTO shipments (order_id, tracking_number, courier_name, status) VALUES (?, ?, ?, 'in_transit')",
      [orderId, tracking_number, courier_name]
    );
    await pool.query("UPDATE orders SET status = 'shipped' WHERE id = ?", [orderId]);
  }

  static async deliver(orderId) {
    await pool.query("UPDATE shipments SET status = 'delivered' WHERE order_id = ?", [orderId]);
    await pool.query("UPDATE orders SET status = 'delivered' WHERE id = ?", [orderId]);
  }
}
