import pool from "../../config/db.js";
import { withTransaction } from "../../utils/transaction.js";

export class PaymentService {
  // Business's JazzCash/Easypaisa receiving account numbers, configured by
  // the admin under Settings → Payment accounts (stored in store_settings).
  static async getAccounts() {
    const [rows] = await pool.query("SELECT setting_value FROM store_settings WHERE setting_key = 'payment'");
    const raw = rows[0]?.setting_value;
    const settings = typeof raw === "string" ? JSON.parse(raw) : raw || {};
    const clean = (method) => ({
      number: settings?.[method]?.number || "",
      name: settings?.[method]?.name || "",
    });
    return { jazzcash: clean("jazzcash"), easypaisa: clean("easypaisa") };
  }

  static async submitProof(orderId, paymentToken, { transactionId, receiptPath }) {
    if (!receiptPath)
      throw Object.assign(new Error("Please upload a screenshot of your payment"), { status: 400 });
    if (!paymentToken)
      throw Object.assign(new Error("Payment session not found"), { status: 404 });

    const [rows] = await pool.query(
      "SELECT id, status, method FROM payments WHERE order_id = ? AND payment_token = ?",
      [orderId, paymentToken]
    );
    const payment = rows[0];
    if (!payment) throw Object.assign(new Error("Payment session not found"), { status: 404 });
    if (!["jazzcash", "easypaisa"].includes(payment.method))
      throw Object.assign(new Error("This payment method does not require transfer proof"), { status: 400 });
    if (payment.status !== "pending")
      throw Object.assign(new Error("Proof has already been submitted for this order"), { status: 400 });

    // Compare-and-set: only a still-pending payment can take the proof, so
    // two quick submissions can't both be accepted (or overwrite each other).
    const [update] = await pool.query(
      "UPDATE payments SET status = 'submitted', transaction_id = ?, receipt_path = ?, submitted_at = NOW() WHERE id = ? AND status = 'pending'",
      [transactionId?.trim() || null, receiptPath, payment.id]
    );
    if (update.affectedRows !== 1)
      throw Object.assign(new Error("Proof has already been submitted for this order"), { status: 409 });
    return { status: "submitted" };
  }

  static async adminVerify(paymentId, approve) {
    const [lookup] = await pool.query("SELECT order_id FROM payments WHERE id = ?", [paymentId]);
    if (!lookup[0]) throw Object.assign(new Error("Payment not found"), { status: 404 });

    // Lock the order, then the payment — the same order customer/admin
    // cancellation uses — so a verification and a cancellation of the same
    // order are serialised instead of racing (or deadlocking).
    return withTransaction(async (connection) => {
      const [orders] = await connection.query("SELECT id, status FROM orders WHERE id = ? FOR UPDATE", [lookup[0].order_id]);
      const [payments] = await connection.query("SELECT * FROM payments WHERE id = ? FOR UPDATE", [paymentId]);
      const order = orders[0];
      const payment = payments[0];
      if (!payment) throw Object.assign(new Error("Payment not found"), { status: 404 });
      if (payment.status !== "submitted")
        throw Object.assign(new Error("This payment has already been reviewed"), { status: 409 });
      if (approve && order?.status === "cancelled")
        throw Object.assign(new Error("This order was cancelled, so its payment can't be approved"), { status: 409 });

      const newStatus = approve ? "paid" : "failed";
      await connection.query("UPDATE payments SET status = ?, verified_at = NOW() WHERE id = ?", [newStatus, payment.id]);
      if (approve && order?.status === "pending") {
        await connection.query("UPDATE orders SET status = 'processing' WHERE id = ?", [order.id]);
      }
      return { status: newStatus };
    });
  }

  static async adminList() {
    const [payments] = await pool.query(
      `SELECT p.id, p.order_id, p.amount, p.method, p.status, p.transaction_id, p.receipt_path,
              p.submitted_at, p.verified_at, p.created_at, o.email
       FROM payments p JOIN orders o ON o.id = p.order_id ORDER BY p.created_at DESC`
    );
    return payments;
  }
}
