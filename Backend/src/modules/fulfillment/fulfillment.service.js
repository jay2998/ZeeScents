import pool from "../../config/db.js";
import { withTransaction } from "../../utils/transaction.js";
import { addOrderEvent } from "../../utils/orderEvents.js";
import { notifyOrderStatus } from "../orders/order.notify.js";
import { InventoryService } from "../inventory/inventory.service.js";
import fs from "fs";
import path from "path";

// Couriers commonly used for domestic delivery in Pakistan. "Own delivery"
// covers the store's own rider, where there's no tracking number.
export const COURIERS = ["TCS", "Leopards", "M&P", "PostEx", "Trax", "Call Courier", "BlueEx", "Rider", "Pakistan Post", "Own delivery"];
const NO_TRACKING = "Own delivery";

const httpError = (message, status = 400) => Object.assign(new Error(message), { status });

function cleanShipment({ courier, tracking_number, tracking_url, note }) {
  const cleanCourier = String(courier || "").trim().slice(0, 60);
  const tracking = String(tracking_number || "").trim().slice(0, 100);
  const url = String(tracking_url || "").trim().slice(0, 500);
  if (!cleanCourier) throw httpError("Choose the courier.");
  if (cleanCourier !== NO_TRACKING && tracking.length < 3) throw httpError("Enter the tracking number from the courier's receipt.");
  if (url && !/^https?:\/\/\S+$/i.test(url)) throw httpError("The tracking link must start with http:// or https://");
  return { courier: cleanCourier, tracking: tracking || null, url: url || null, note: String(note || "").trim().slice(0, 500) || null };
}

function cleanHandover(body) {
  const date = String(body.handover_date || "").trim();
  const time = String(body.handover_time || "").trim();
  const branch = String(body.courier_branch || "").trim().slice(0, 120);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw httpError("Enter the date and time the parcel was handed to the courier.");
  }
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day || Number(time.slice(0, 2)) > 23 || Number(time.slice(3, 5)) > 59) {
    throw httpError("Enter a valid courier handover date and time.");
  }
  if (!branch) throw httpError("Enter the courier branch or office.");
  return { branch, handoverAt: `${date} ${time}:00` };
}

const describeShipment = ({ courier, tracking }) =>
  tracking ? `Shipped with ${courier} — tracking ${tracking}.` : `Out for delivery with ${courier}.`;

async function lockOrder(connection, orderId) {
  const [[order]] = await connection.query(
    `SELECT o.*, p.method AS payment_method, p.status AS payment_status
     FROM orders o LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.id = ? FOR UPDATE`,
    [orderId]
  );
  if (!order) throw httpError("Order not found", 404);
  return order;
}

// An online payment must have arrived before an order is confirmed or
// shipped; cash on delivery is collected by the courier.
export function assertPaidIfOnline(order) {
  if (order.payment_method === "jazzcash" && !["paid", "partially_refunded"].includes(order.payment_status)) {
    throw httpError("This order's JazzCash payment hasn't been received yet, so it can't be confirmed or shipped.", 409);
  }
}

export class FulfillmentService {
  static async detail(orderId) {
    const [[order]] = await pool.query(
      `SELECT o.id, o.status, o.created_at, o.confirmed_at, o.shipped_at, o.delivered_at,
              p.method AS payment_method, p.status AS payment_status
       FROM orders o LEFT JOIN payments p ON p.order_id = o.id WHERE o.id = ?`,
      [orderId]
    );
    if (!order) throw httpError("Order not found", 404);
    const [shipments] = await pool.query(
      `SELECT id, courier_name AS courier, tracking_number, tracking_url, note, courier_branch, handover_at, courier_receipt_path, status, customer_notified, shipped_at, delivered_at
       FROM shipments WHERE order_id = ? ORDER BY id DESC`,
      [orderId]
    );
    const [events] = await pool.query(
      "SELECT id, actor, type, message, visible_to_customer, created_at FROM order_events WHERE order_id = ? ORDER BY created_at DESC, id DESC",
      [orderId]
    );
    return { order, shipment: shipments[0] || null, shipments, events, couriers: COURIERS };
  }

  // Creates the shipment and marks the order shipped — the "Fulfill items"
  // step. Confirms the order too if it was still pending.
  static async fulfill(orderId, body, receiptFile) {
    const shipment = cleanShipment(body);
    const handover = cleanHandover(body);
    if (!receiptFile) throw httpError("Upload the courier receipt.");
    const notify = body.notify !== false && body.notify !== "false";
    try {
    await withTransaction(async (connection) => {
      const order = await lockOrder(connection, orderId);
      if (!["pending", "processing"].includes(order.status)) {
        throw httpError(order.status === "cancelled" ? "A cancelled order can't be shipped." : "This order has already been shipped.", 409);
      }
      assertPaidIfOnline(order);

      if (order.status === "pending") {
        await addOrderEvent(connection, orderId, { actor: "admin", type: "confirmed", message: "Order confirmed." });
      }
      await connection.query(
        `INSERT INTO shipments (order_id, courier_name, tracking_number, tracking_url, note, courier_branch, handover_at, courier_receipt_path, customer_notified, status, shipped_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_transit', ?)`,
        [orderId, shipment.courier, shipment.tracking, shipment.url, shipment.note, handover.branch, handover.handoverAt, receiptFile.filename, notify, handover.handoverAt]
      );
      await connection.query(
        "UPDATE orders SET status = 'shipped', confirmed_at = COALESCE(confirmed_at, NOW()), shipped_at = ? WHERE id = ?",
        [handover.handoverAt, orderId]
      );
      // The reserved units leave stock now, at today's average cost.
      await InventoryService.ship(connection, orderId);
      await addOrderEvent(connection, orderId, { actor: "admin", type: "fulfilled", message: describeShipment(shipment) });
      if (shipment.note) await addOrderEvent(connection, orderId, { actor: "admin", type: "note", message: shipment.note, visible: false });
    });
    } catch (error) {
      try { fs.unlinkSync(receiptFile.path); } catch { /* already removed */ }
      throw error;
    }
    if (notify) void notifyOrderStatus(orderId, "shipped");
    return FulfillmentService.detail(orderId);
  }

  static async receiptPath(orderId) {
    const [[shipment]] = await pool.query(
      "SELECT courier_receipt_path FROM shipments WHERE order_id = ? ORDER BY id DESC LIMIT 1",
      [orderId]
    );
    if (!shipment) throw httpError("Shipment not found.", 404);
    const filename = path.basename(String(shipment.courier_receipt_path || ""));
    if (!filename) throw httpError("No courier receipt was uploaded for this shipment.", 404);
    const filePath = path.join(process.cwd(), "private_uploads", "shipment_receipts", filename);
    if (!fs.existsSync(filePath)) throw httpError("The courier receipt file is missing.", 404);
    return filePath;
  }

  // Fixes a typo'd tracking number or courier after shipping.
  static async updateTracking(orderId, body) {
    const shipment = cleanShipment(body);
    const notify = Boolean(body.notify);
    await withTransaction(async (connection) => {
      const order = await lockOrder(connection, orderId);
      if (order.status !== "shipped") throw httpError("Tracking can only be changed while the order is on its way.", 409);
      const [[current]] = await connection.query("SELECT id FROM shipments WHERE order_id = ? ORDER BY id DESC LIMIT 1 FOR UPDATE", [orderId]);
      if (!current) throw httpError("This order has no shipment yet.", 409);
      await connection.query(
        "UPDATE shipments SET courier_name = ?, tracking_number = ?, tracking_url = ?, note = ?, customer_notified = customer_notified OR ? WHERE id = ?",
        [shipment.courier, shipment.tracking, shipment.url, shipment.note, notify, current.id]
      );
      await addOrderEvent(connection, orderId, {
        actor: "admin",
        type: "tracking_updated",
        message: `Tracking updated: ${describeShipment(shipment)}`,
        visible: notify,
      });
    });
    if (notify) void notifyOrderStatus(orderId, "tracking_updated");
    return FulfillmentService.detail(orderId);
  }

  static async markDelivered(orderId) {
    await withTransaction(async (connection) => {
      const order = await lockOrder(connection, orderId);
      if (order.status !== "shipped") throw httpError("Only an order that has been shipped can be marked delivered.", 409);
      await connection.query("UPDATE shipments SET status = 'delivered', delivered_at = NOW() WHERE order_id = ? AND status = 'in_transit'", [orderId]);
      await connection.query("UPDATE orders SET status = 'delivered', delivered_at = NOW() WHERE id = ?", [orderId]);
      // Cash on delivery: the courier has collected the payment. It becomes
      // cash for the store only when the courier pays it over (Finance → COD
      // settlements); until then it is a receivable.
      if (order.payment_method === "cod") {
        await connection.query("UPDATE payments SET status = 'paid' WHERE order_id = ? AND status = 'pending'", [orderId]);
      }
      await addOrderEvent(connection, orderId, { actor: "admin", type: "delivered", message: "Delivered to the customer." });
    });
    void notifyOrderStatus(orderId, "delivered");
    return FulfillmentService.detail(orderId);
  }

  // A parcel the courier couldn't deliver comes back to the store; the
  // order returns to "processing" so it can be re-shipped or cancelled.
  static async markReturnedToSender(orderId, { note }) {
    await withTransaction(async (connection) => {
      const order = await lockOrder(connection, orderId);
      if (order.status !== "shipped") throw httpError("Only an order on its way can be marked as returned by the courier.", 409);
      await connection.query("UPDATE shipments SET status = 'failed' WHERE order_id = ? AND status = 'in_transit'", [orderId]);
      await connection.query("UPDATE orders SET status = 'processing', shipped_at = NULL WHERE id = ?", [orderId]);
      // The parcel is back on the shelf, still held for this order.
      await InventoryService.unship(connection, orderId);
      await addOrderEvent(connection, orderId, {
        actor: "admin",
        type: "delivery_failed",
        message: String(note || "").trim().slice(0, 500) || "The courier couldn't deliver the parcel and returned it to us.",
      });
    });
    return FulfillmentService.detail(orderId);
  }
}
