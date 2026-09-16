import pool from "../../config/db.js";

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

    await pool.query(
      "UPDATE payments SET status = 'submitted', transaction_id = ?, receipt_path = ?, submitted_at = NOW() WHERE id = ?",
      [transactionId?.trim() || null, receiptPath, payment.id]
    );
    return { status: "submitted" };
  }

  static async adminVerify(paymentId, approve) {
    const [rows] = await pool.query("SELECT * FROM payments WHERE id = ?", [paymentId]);
    const payment = rows[0];
    if (!payment) throw Object.assign(new Error("Payment not found"), { status: 404 });
    if (payment.status !== "submitted")
      throw Object.assign(new Error("Only payments with submitted proof can be verified"), { status: 400 });

    const newStatus = approve ? "paid" : "failed";
    await pool.query("UPDATE payments SET status = ?, verified_at = NOW() WHERE id = ?", [newStatus, payment.id]);
    if (approve) {
      await pool.query("UPDATE orders SET status = 'processing' WHERE id = ?", [payment.order_id]);
    }
    return { status: newStatus };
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
