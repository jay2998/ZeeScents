import fs from "fs";
import bcrypt from "bcryptjs";
import pool from "../../config/db.js";
import { withTransaction } from "../../utils/transaction.js";
import { addOrderEvent } from "../../utils/orderEvents.js";
import { COURIERS } from "../fulfillment/fulfillment.service.js";

// ─── CSV parsing (RFC-4180-ish, no external dependency) ─────────────────────

const parseCsvText = (text) => {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const len = text.length;
  while (i < len) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"') { inQuotes = true; i++; continue; }
    if (ch === ",") { row.push(field); field = ""; i++; continue; }
    if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
      i++;
      continue;
    }
    if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
      i++;
      continue;
    }
    field += ch;
    i++;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
};

const normalizeHeader = (cell) =>
  String(cell || "")
    .trim()
    .replace(/\uFEFF/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const COLUMN_ALIASES = {
  customer_name: ["customer_name", "name", "customer name", "full name", "full_name"],
  customer_email: ["customer_email", "email", "customer email", "email_address"],
  customer_phone: ["customer_phone", "phone", "customer phone", "mobile", "phone_number"],
  order_reference: ["order_reference", "order id", "order_id", "reference"],
  order_date: ["order_date", "date", "order date", "ordered_at", "placed_at"],
  address_line1: ["address_line1", "line1", "address line 1", "street", "address"],
  address_line2: ["address_line2", "line2", "address line 2"],
  city: ["city"],
  state: ["state", "province"],
  postal_code: ["postal_code", "zip", "zip_code", "postal code"],
  country: ["country"],
  sku: ["sku", "product", "product_sku", "item"],
  skus: ["skus", "products", "items"],
  quantity: ["quantity", "qty", "quantities"],
  quantities: ["quantities", "qtys"],
  price: ["price", "unit_price", "prices"],
  prices: ["prices", "unit_prices"],
  total: ["total", "total_amount", "order total", "grand_total"],
  payment_method: ["payment_method", "payment method", "method"],
  payment_status: ["payment_status", "payment status", "payment state"],
  fulfillment_status: ["fulfillment_status", "fulfillment status", "status", "order_status"],
  carrier: ["carrier", "courier", "shipping carrier", "courier_name"],
  tracking_number: ["tracking_number", "tracking", "tracking number"],
};

const resolveColumn = (headers, key) => {
  const aliases = new Set(COLUMN_ALIASES[key].map(normalizeHeader));
  for (let i = 0; i < headers.length; i++) {
    if (aliases.has(headers[i])) return i;
  }
  return -1;
};

const parseFile = (filePath) => {
  const text = fs.readFileSync(filePath, "utf8");
  const rawRows = parseCsvText(text);
  const dataRows = [];
  let header = null;
  for (const raw of rawRows) {
    if (raw.every((cell) => cell === "")) continue;
    if (String(raw[0] || "").trim().startsWith("#")) continue; // comment line in template
    if (!header) {
      header = raw.map((cell) => normalizeHeader(cell));
      continue;
    }
    const obj = {};
    header.forEach((key, index) => {
      if (key) obj[key] = raw[index] !== undefined ? String(raw[index]) : "";
    });
    dataRows.push(obj);
  }
  return { header, rows: dataRows };
};

// ─── Validation helpers ─────────────────────────────────────────────────────

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const normalizePhone = (value) => {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return (raw.startsWith("+") ? "+" : "") + digits;
};

const phoneDigits = (value) => String(value || "").replace(/\D/g, "");

const parseMoney = (value) => {
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
};

const parseIntSafe = (value) => {
  const n = Number(String(value).trim());
  return Number.isFinite(n) && Number.isInteger(n) ? n : null;
};

const splitList = (value) =>
  String(value || "").split("|").map((v) => v.trim()).filter(Boolean);

const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];
const FULFILLMENT_MAP = {
  pending: "pending", unconfirmed: "pending",
  processing: "processing", unfulfilled: "processing",
  shipped: "shipped", in_transit: "shipped", "in transit": "shipped",
  delivered: "delivered",
  cancelled: "cancelled",
};
const PAYMENT_STATUSES = ["pending", "submitted", "paid", "failed", "refunded", "partially_refunded", "refund_due"];
const PAYMENT_METHODS = ["cod", "jazzcash", "easypaisa"];

const REQUIRED_COLUMNS = [
  "customer_name", "customer_email", "order_date",
  "sku", "quantity", "price", "total",
  "payment_method", "payment_status", "fulfillment_status",
];

const ADDRESS_COLUMNS = ["address_line1", "address_line2", "city", "state", "postal_code", "country"];

const httpError = (message, status = 400) => Object.assign(new Error(message), { status });

// ─── Import service ─────────────────────────────────────────────────────────

export class ImportService {
  static async importCustomersCsv({ filePath, filename, clearBlanks, confirm, adminId, adminEmail }) {
    const { header, rows } = parseFile(filePath);
    try { fs.unlinkSync(filePath); } catch { /* file already removed */ }

    if (!header) {
      throw httpError("The CSV file is empty or has no header row.");
    }

    const missing = REQUIRED_COLUMNS.filter((key) => resolveColumn(header, key) === -1);
    if (missing.length) {
      throw httpError(`Missing required columns: ${missing.join(", ")}. Download the CSV template from the Import Customers CSV button.`);
    }
    if (!rows.length) {
      throw httpError("The CSV file contains no data rows.");
    }

    // 1) Per-row validation.
    const validated = rows.map((raw, index) => this.validateRow(header, raw, index + 2));

    // 2) Group rows into orders. Rows sharing an order reference (or the same
    //    customer email + order date + total) become one order's line items.
    const groups = this.groupIntoOrders(validated);

    // 3) Preview / dry run: resolve customers and existing orders without
    //    writing anything, so the admin can see create vs update before
    //    confirming.
    const preview = await this.previewGroups(groups, clearBlanks);

    if (!confirm) return preview;

    // 4) Apply: one transaction per order group, so one bad row never rolls
    //    back a good one. Re-importing the same file is safe because an
    //    existing order (same customer, date and total) is updated instead of
    //    duplicated.
    const results = [];
    let created = 0, updated = 0, skipped = 0, failed = 0;
    for (const group of preview.groups) {
      const outcome = await this.applyGroup(group, clearBlanks, adminId);
      results.push(...outcome.rows);
      for (const row of outcome.rows) {
        if (row.status === "created") created++;
        else if (row.status === "updated") updated++;
        else if (row.status === "skipped") skipped++;
        else failed++;
      }
    }

    // 5) Audit history: who imported what and when. The admin JWT carries only
    //    the user id, so fall back to a lookup to keep admin_email populated.
    let auditLogId = null;
    try {
      let resolvedEmail = adminEmail || null;
      if (!resolvedEmail && adminId) {
        const [[account]] = await pool.query("SELECT email FROM users WHERE id = ?", [adminId]);
        resolvedEmail = account?.email || null;
      }
      const [inserted] = await pool.query(
        `INSERT INTO import_audit_logs (admin_id, admin_email, filename, rows_total, rows_created, rows_updated, rows_skipped, rows_failed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [adminId, resolvedEmail, filename || null, rows.length, created, updated, skipped, failed]
      );
      auditLogId = inserted.insertId;
    } catch (error) {
      console.error("[import] audit log write failed:", error.message);
    }

    return {
      preview: false,
      summary: { total: rows.length, created, updated, skipped, failed },
      results,
      auditLogId,
    };
  }

  // ─── Validation ───────────────────────────────────────────────────────────

  static validateRow(header, raw, rowNumber) {
    // parseFile keys each row object by its normalized header name.
    const get = (key) => String(raw[key] !== undefined ? raw[key] : "").trim();

    const customer_name = get("customer_name");
    const customer_email = get("customer_email").toLowerCase();
    const customer_phone = get("customer_phone");
    const order_date = get("order_date");
    const fulfillment_status = String(get("fulfillment_status")).toLowerCase().replace(/\s+/g, "_");
    const payment_method = String(get("payment_method")).toLowerCase();
    const payment_status = String(get("payment_status")).toLowerCase();
    const carrier = get("carrier");
    const tracking_number = get("tracking_number");

    const errors = [];
    if (!customer_name) errors.push("Customer name is required.");
    if (!customer_email) errors.push("Customer email is required.");
    else if (!EMAIL_RE.test(customer_email)) errors.push("Invalid email address.");
    else if (customer_email.length > 255) errors.push("Email address is too long.");

    if (customer_phone && !normalizePhone(customer_phone)) errors.push("Invalid phone number.");

    if (!order_date) errors.push("Order date is required.");
    else {
      const m = DATE_RE.exec(order_date);
      if (!m) errors.push("Order date must be YYYY-MM-DD.");
      else {
        const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
        if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
          errors.push("Invalid order date.");
        }
      }
    }

    if (!payment_method || !PAYMENT_METHODS.includes(payment_method)) errors.push(`Payment method must be one of: ${PAYMENT_METHODS.join(", ")}.`);
    if (!payment_status || !PAYMENT_STATUSES.includes(payment_status)) errors.push(`Payment status must be one of: ${PAYMENT_STATUSES.join(", ")}.`);

    const targetStatus = FULFILLMENT_MAP[fulfillment_status];
    if (!targetStatus) errors.push('Fulfillment status must be one of: pending, processing, shipped, delivered, cancelled.');
    if (targetStatus === "shipped" || targetStatus === "delivered") {
      if (!carrier) errors.push("Courier is required when fulfillment status is shipped or delivered.");
      else if (!COURIERS.includes(carrier)) errors.push(`Unknown courier "${carrier}".`);
      if (carrier && carrier !== "Own delivery" && !tracking_number) errors.push("Tracking number is required unless the courier is 'Own delivery'.");
    }

    const skus = splitList(get("sku"));
    const quantities = splitList(get("quantity"));
    const prices = splitList(get("price"));

    const lineCount = Math.max(skus.length, quantities.length, prices.length);
    if (!lineCount) errors.push("At least one item (SKU, quantity, price) is required.");

    const items = [];
    for (let i = 0; i < lineCount; i++) {
      const sku = skus[i] || "";
      const qty = parseIntSafe(quantities[i] || "0");
      const price = parseMoney(prices[i] || "0");
      if (!sku) errors.push(`Item ${i + 1}: SKU is required.`);
      else if (sku.length > 255) errors.push(`Item ${i + 1}: SKU is too long.`);
      if (!qty || qty < 1) errors.push(`Item ${i + 1}: quantity must be a whole number of 1 or more.`);
      if (price === null || price < 0) errors.push(`Item ${i + 1}: price must be a valid number of 0 or more.`);
      items.push({ sku, quantity: qty, price: price === null ? 0 : price });
    }

    const total = parseMoney(get("total"));
    if (total === null || total < 0) errors.push("Total must be a valid number of 0 or more.");

    return {
      row: rowNumber,
      customer_name,
      customer_email,
      customer_phone,
      phoneKey: customer_phone ? phoneDigits(customer_phone) : "",
      order_date,
      order_reference: get("order_reference"),
      address: Object.fromEntries(ADDRESS_COLUMNS.map((key) => [key, get(key)])),
      country: get("country") || "Pakistan",
      payment_method,
      payment_status,
      fulfillment_status: targetStatus,
      carrier,
      tracking_number,
      items,
      total,
      errors,
      valid: !errors.length,
    };
  }

  // ─── Grouping ─────────────────────────────────────────────────────────────

  static groupIntoOrders(validated) {
    const groups = [];
    const byKey = new Map();
    const redundant = new Set();

    for (const row of validated) {
      if (!row.valid) {
        groups.push({ rows: [row], key: `row:${row.row}`, orderKey: null });
        continue;
      }
      const groupKey = row.order_reference || `${row.customer_email}|${row.order_date}|${String(row.total || 0)}`;
      let group = byKey.get(groupKey);
      if (!group) {
        group = { rows: [], key: groupKey, orderKey: groupKey };
        byKey.set(groupKey, group);
        groups.push(group);
      }
      const duplicate = group.rows.some((existing) => existing.valid &&
        !existing.skipped &&
        existing.items.length === 1 && row.items.length === 1 &&
        existing.items[0].sku === row.items[0].sku &&
        existing.items[0].quantity === row.items[0].quantity &&
        existing.items[0].price === row.items[0].price);
      if (duplicate) redundant.add(row.row);
      group.rows.push(row);
    }

    for (const group of groups) {
      for (const row of group.rows) {
        if (redundant.has(row.row)) row.skipped = true;
      }
    }
    return groups;
  }

  // ─── Preview ──────────────────────────────────────────────────────────────

  // Resolves every SKU referenced by a valid row against products.slug and
  // returns a Map<sku, errorMessage> for the ones that do not exist. Unknown
  // SKUs are reported per item so the preview matches the apply path.
  static async lookupSkuErrors(groups) {
    const skus = new Set();
    for (const group of groups) {
      for (const row of group.rows) {
        if (!row.valid || row.skipped) continue;
        for (const item of row.items) {
          if (item.sku) skus.add(item.sku);
        }
      }
    }

    const errors = new Map();
    if (!skus.size) return errors;

    try {
      const [products] = await pool.query(
        `SELECT slug FROM products WHERE slug IN (?)`,
        [[...skus]]
      );
      const found = new Set(products.map((p) => p.slug));
      for (const sku of skus) {
        if (!found.has(sku)) errors.set(sku, `Unknown product SKU "${sku}".`);
      }
    } catch (error) {
      // If the lookup itself fails, surface it rather than silently passing
      // rows that the apply path would reject.
      for (const sku of skus) errors.set(sku, "Could not verify product SKUs.");
    }
    return errors;
  }

  static async previewGroups(groups, clearBlanks) {
    const results = [];

    // SKUs must resolve to a product (matched on products.slug), exactly as the
    // apply path checks inside its transaction. Without this the preview reports
    // rows as "created" that the confirm run then rejects as unknown SKUs.
    const skuErrors = await this.lookupSkuErrors(groups);

    for (const group of groups) {
      const groupRows = group.rows;
      const firstValid = groupRows.find((r) => r.valid && !r.skipped);

      if (firstValid) {
        for (const item of firstValid.items) {
          const message = skuErrors.get(item.sku);
          if (message && !firstValid.errors.includes(message)) firstValid.errors.push(message);
        }
        if (firstValid.errors.length) firstValid.valid = false;
      }

      // Re-read after the SKU check above: a row can start valid and become
      // invalid once its SKUs are verified against the products table.
      const lead = firstValid && firstValid.valid ? firstValid : null;
      if (!lead) {
        for (const row of groupRows) {
          if (row.skipped) {
            results.push(this.resultRow(row, "skipped", null, null, ["Duplicate item row within the same order."]));
          } else {
            results.push(this.resultRow(row, "failed", null, null, row.errors));
          }
        }
        continue;
      }

      if (groupRows.some((r) => r.skipped)) {
        for (const row of groupRows) {
          if (row.skipped) results.push(this.resultRow(row, "skipped", null, null, ["Duplicate item row within the same order."]));
        }
      }

      let customer = null;
      let customerMatchType = null;
      try {
        const [users] = await pool.query(
          "SELECT id, email, first_name, last_name FROM users WHERE email = ? AND role = 'customer'",
          [lead.customer_email]
        );
        if (users[0]) {
          customer = users[0];
          customerMatchType = "email";
        } else if (lead.phoneKey) {
          const [profiles] = await pool.query(
            "SELECT u.id, u.email, u.first_name, u.last_name, cp.phone FROM users u LEFT JOIN customer_profiles cp ON cp.user_id = u.id WHERE u.role = 'customer'",
          );
          const match = profiles.find((p) => p.phone && phoneDigits(p.phone) === lead.phoneKey);
          if (match) { customer = match; customerMatchType = "phone"; }
        }
      } catch (error) {
        for (const row of groupRows) {
          if (!row.skipped && row.valid) results.push(this.resultRow(row, "failed", null, null, ["Could not look up existing customers."]));
        }
        continue;
      }

      let existingOrder = null;
      if (customer) {
        try {
          const [orders] = await pool.query(
            `SELECT id, status, user_id, total_amount, DATE(created_at) AS order_date FROM orders
             WHERE user_id = ? AND DATE(created_at) = ? AND total_amount = ?
             ORDER BY id DESC LIMIT 1`,
            [customer.id, lead.order_date, Number(lead.total || 0)]
          );
          existingOrder = orders[0] || null;
        } catch (error) {
          for (const row of groupRows) {
            if (!row.skipped && row.valid) results.push(this.resultRow(row, "failed", null, null, ["Could not look up existing orders."]));
          }
          continue;
        }
      }

      for (const row of groupRows) {
        if (row.skipped) continue;
        if (!row.valid) {
          results.push(this.resultRow(row, "failed", null, null, row.errors));
          continue;
        }
        results.push(this.resultRow(row, existingOrder ? "updated" : "created", customer ? customer.id : null, existingOrder ? existingOrder.id : null, [], {
          customer: customer ? { id: customer.id, name: `${customer.first_name} ${customer.last_name}`.trim(), email: customer.email } : null,
          matchBy: customerMatchType || "none",
          orderExists: !!existingOrder,
          clearBlanks,
        }));
      }
    }

    const summary = { total: results.length, created: 0, updated: 0, skipped: 0, failed: 0 };
    for (const result of results) {
      if (result.status === "created") summary.created++;
      else if (result.status === "updated") summary.updated++;
      else if (result.status === "skipped") summary.skipped++;
      else summary.failed++;
    }

    return { preview: true, summary, results, groups };
  }

  // ─── Apply ────────────────────────────────────────────────────────────────

  static async applyGroup(group, clearBlanks, adminId) {
    const rows = [];
    let status = "created";

    const firstValid = group.rows.find((r) => r.valid && !r.skipped);
    if (!firstValid) {
      for (const row of group.rows) {
        rows.push(this.resultRow(row, "failed", null, null, row.errors));
      }
      return { rows, status: "failed" };
    }

    try {
      return await withTransaction(async (connection) => {
        // 1) Customer: match by email first, phone as fallback; create when missing.
        let customer = null;
        const [users] = await connection.query(
          "SELECT id, email, first_name, last_name FROM users WHERE email = ? AND role = 'customer'",
          [firstValid.customer_email]
        );
        if (users[0]) {
          customer = users[0];
        } else if (firstValid.phoneKey) {
          const [profiles] = await connection.query(
            `SELECT u.id, u.email, u.first_name, u.last_name, cp.phone
             FROM users u LEFT JOIN customer_profiles cp ON cp.user_id = u.id WHERE u.role = 'customer'`,
          );
          const match = profiles.find((p) => p.phone && phoneDigits(p.phone) === firstValid.phoneKey);
          if (match) customer = match;
        }

        let customerCreated = false;
        if (!customer) {
          const nameParts = this.splitName(firstValid.customer_name);
          const [inserted] = await connection.query(
            "INSERT INTO users (email, password_hash, first_name, last_name, role) VALUES (?, ?, ?, ?, 'customer')",
            [firstValid.customer_email, await bcrypt.hash(Math.random().toString(36).slice(2), 10), nameParts.first, nameParts.last]
          );
          await connection.query("INSERT INTO customer_profiles (user_id, phone) VALUES (?, ?)", [inserted.insertId, firstValid.customer_phone || null]);
          const profileFields = this.profileUpdates(inserted.insertId, firstValid, clearBlanks);
          if (profileFields.set.length) {
            await connection.query(`UPDATE customer_profiles SET ${profileFields.set.join(", ")} WHERE user_id = ?`, [...profileFields.params, inserted.insertId]);
          }
          const [newUser] = await connection.query("SELECT id, email, first_name, last_name FROM users WHERE id = ?", [inserted.insertId]);
          customer = newUser[0];
          customerCreated = true;
        } else {
          const nameParts = this.splitName(firstValid.customer_name);
          const updates = [];
          const params = [];
          if (firstValid.customer_name) {
            updates.push("first_name = ?, last_name = ?");
            params.push(nameParts.first, nameParts.last);
          }
          if (customer.email !== firstValid.customer_email) {
            const [dups] = await connection.query("SELECT id FROM users WHERE email = ? AND id <> ?", [firstValid.customer_email, customer.id]);
            if (dups.length) throw httpError(`The email ${firstValid.customer_email} is already used by another customer.`);
            updates.push("email = ?");
            params.push(firstValid.customer_email);
          }
          if (updates.length) await connection.query(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, [...params, customer.id]);

          const profileFields = this.profileUpdates(customer.id, firstValid, clearBlanks);
          if (profileFields.set.length) {
            await connection.query(`UPDATE customer_profiles SET ${profileFields.set.join(", ")} WHERE user_id = ?`, [...profileFields.params, customer.id]);
          } else {
            const [existing] = await connection.query("SELECT id FROM customer_profiles WHERE user_id = ?", [customer.id]);
            if (!existing.length) {
              await connection.query("INSERT INTO customer_profiles (user_id, phone) VALUES (?, ?)", [customer.id, firstValid.customer_phone || null]);
            }
          }
        }

        // 2) Order: update existing match (retry-safe) or create.
        let order = null;
        const [orders] = await connection.query(
          `SELECT id, status, total_amount FROM orders WHERE user_id = ? AND DATE(created_at) = ? AND total_amount = ? ORDER BY id DESC LIMIT 1`,
          [customer.id, firstValid.order_date, Number(firstValid.total || 0)]
        );
        order = orders[0] || null;
        const orderCreated = !order;

        const shippingAddress = this.buildShippingAddress(order, firstValid, clearBlanks);

        let finalOrderStatus = order ? order.status : "pending";
        const targetStatus = firstValid.fulfillment_status;
        if (orderCreated) {
          finalOrderStatus = ORDER_STATUSES.includes(targetStatus) ? targetStatus : "pending";
        } else if (targetStatus === "processing" && order.status === "pending") {
          finalOrderStatus = "processing";
        } else if (targetStatus === "shipped" && ["pending", "processing"].includes(order.status)) {
          finalOrderStatus = "shipped";
        } else if (targetStatus === "delivered" && order.status !== "delivered" && order.status !== "cancelled") {
          finalOrderStatus = "shipped";
        } else if (targetStatus === "cancelled" && order.status !== "delivered" && order.status !== "cancelled") {
          finalOrderStatus = "cancelled";
        }

        const now = new Date();
        const shippedAt = orderCreated ? `${firstValid.order_date} 00:00:00` : now.toISOString().slice(0, 19).replace("T", " ");

        if (orderCreated) {
          const [created] = await connection.query(
            `INSERT INTO orders (user_id, email, phone, total_amount, subtotal, tax_amount, shipping_cost, discount_amount, status, shipping_address, created_at)
             VALUES (?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?)`,
            [customer.id, customer.email, firstValid.customer_phone || null, Number(firstValid.total || 0), Number(firstValid.total || 0), finalOrderStatus, JSON.stringify(shippingAddress), `${firstValid.order_date} 00:00:00`]
          );
          order = { id: created.insertId, status: finalOrderStatus, total_amount: firstValid.total };
        } else {
          await connection.query(
            `UPDATE orders SET email = ?, phone = ?, total_amount = ?, subtotal = ?, status = ?, shipping_address = ? WHERE id = ?`,
            [customer.email, firstValid.customer_phone || null, Number(firstValid.total || 0), Number(firstValid.total || 0), finalOrderStatus, JSON.stringify(shippingAddress), order.id]
          );
        }

        // 3) Line items: replace with CSV items (products validated by SKU).
        await connection.query("DELETE FROM order_items WHERE order_id = ?", [order.id]);
        const lineItems = [];
        for (const item of firstValid.items) {
          const [products] = await connection.query("SELECT id, name FROM products WHERE slug = ? LIMIT 1", [item.sku]);
          if (!products[0]) throw httpError(`Unknown product SKU "${item.sku}".`);
          lineItems.push([order.id, products[0].id, item.quantity, item.price]);
        }
        if (lineItems.length) {
          await connection.query("INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES ?", [lineItems]);
        }

        // 4) Payment.
        const [payments] = await connection.query("SELECT id, status FROM payments WHERE order_id = ? ORDER BY id LIMIT 1", [order.id]);
        if (payments[0]) {
          await connection.query("UPDATE payments SET amount = ?, method = ?, status = ? WHERE id = ?",
            [Number(firstValid.total || 0), firstValid.payment_method, firstValid.payment_status, payments[0].id]);
        } else {
          await connection.query("INSERT INTO payments (order_id, amount, method, status) VALUES (?, ?, ?, ?)",
            [order.id, Number(firstValid.total || 0), firstValid.payment_method, firstValid.payment_status]);
        }

        // 5) Fulfillment: never ship/deliver without carrier (+tracking unless "Own delivery").
        if (orderCreated || targetStatus !== order.status) {
          if (targetStatus === "shipped" || targetStatus === "delivered") {
            const carrier = String(firstValid.carrier || "Own delivery").slice(0, 60);
            const tracking = String(firstValid.tracking_number || "").slice(0, 100) || null;
            if (carrier !== "Own delivery" && !tracking) throw httpError("Tracking number is required for shipped or delivered orders.");
            const [shipments] = await connection.query("SELECT id, status FROM shipments WHERE order_id = ? ORDER BY id DESC LIMIT 1", [order.id]);
            if (!shipments[0]) {
              await connection.query(
                "INSERT INTO shipments (order_id, courier_name, tracking_number, status, shipped_at) VALUES (?, ?, ?, 'in_transit', ?)",
                [order.id, carrier, tracking, shippedAt]
              );
            } else {
              await connection.query(
                "UPDATE shipments SET courier_name = ?, tracking_number = ?, status = 'in_transit', shipped_at = COALESCE(shipped_at, ?) WHERE id = ?",
                [carrier, tracking, shippedAt, shipments[0].id]
              );
            }
            await connection.query("UPDATE orders SET status = 'shipped', shipped_at = COALESCE(shipped_at, ?) WHERE id = ?", [shippedAt, order.id]);
            await addOrderEvent(connection, order.id, { actor: "admin", type: "fulfilled", message: `Imported: shipped with ${carrier}${tracking ? ` — tracking ${tracking}` : ""}.` });
            if (targetStatus === "delivered") {
              await connection.query("UPDATE shipments SET status = 'delivered', delivered_at = ? WHERE order_id = ? AND status = 'in_transit'", [shippedAt, order.id]);
              await connection.query("UPDATE orders SET status = 'delivered', delivered_at = ? WHERE id = ?", [shippedAt, order.id]);
              if (firstValid.payment_method === "cod") {
                await connection.query("UPDATE payments SET status = 'paid' WHERE order_id = ? AND status = 'pending'", [order.id]);
              }
              await addOrderEvent(connection, order.id, { actor: "admin", type: "delivered", message: "Imported: delivered to the customer." });
            }
          } else if (targetStatus === "cancelled" && order.status !== "delivered" && order.status !== "cancelled") {
            await connection.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [order.id]);
            await addOrderEvent(connection, order.id, { actor: "admin", type: "cancelled", message: "Imported: order cancelled." });
          }
        }

        if (orderCreated) {
          await addOrderEvent(connection, order.id, { actor: "admin", type: "placed", message: "Imported via Customers CSV import." });
        }

        status = orderCreated ? "created" : "updated";
        for (const row of group.rows) {
          if (row.skipped) { rows.push(this.resultRow(row, "skipped", customer.id, order.id, ["Duplicate item row within the same order."])); continue; }
          if (!row.valid) { rows.push(this.resultRow(row, "failed", customer.id, order.id, row.errors)); continue; }
          rows.push(this.resultRow(row, status, customer.id, order.id, [], { customerCreated }));
        }
        return { rows, status };
      });
    } catch (error) {
      for (const row of group.rows) {
        if (row.skipped) { rows.push(this.resultRow(row, "skipped", null, null, ["Duplicate item row within the same order."])); continue; }
        rows.push(this.resultRow(row, "failed", null, null, [error.message || "Could not import this order."]));
      }
      return { rows, status: "failed" };
    }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  static splitName(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return { first: "", last: "" };
    return { first: parts[0].slice(0, 80), last: parts.slice(1).join(" ").slice(0, 80) };
  }

  static profileUpdates(userId, row, clearBlanks) {
    const set = [];
    const params = [];
    const consider = (column, value) => {
      const provided = value !== undefined && value !== null && String(value).trim() !== "";
      if (provided || clearBlanks) {
        set.push(`${column} = ?`);
        params.push(provided ? String(value).trim() : null);
      }
    };
    consider("phone", row.customer_phone);
    consider("city", row.address.city);
    consider("state", row.address.state);
    consider("zip_code", row.address.postal_code);
    consider("country", row.address.country || "Pakistan");
    consider("default_shipping_address", row.address.address_line1);
    consider("default_billing_address", row.address.address_line1);
    return { set, params };
  }

  static buildShippingAddress(existingOrder, row, clearBlanks) {
    const old = typeof existingOrder?.shipping_address === "string" ? JSON.parse(existingOrder.shipping_address || "{}") : (existingOrder?.shipping_address || {});
    const take = (key, fallback) => {
      const value = String(row.address[key] || "").trim();
      if (value !== "") return value;
      if (clearBlanks) return "";
      return String(old[key] || fallback || "").trim();
    };
    return {
      fullName: row.customer_name || "",
      phone: take("phone", row.customer_phone || ""),
      line1: take("line1", ""),
      line2: take("line2", ""),
      city: take("city", ""),
      state: take("state", ""),
      postalCode: take("postal_code", ""),
      country: take("country", "Pakistan"),
    };
  }

  static resultRow(row, status, customerId, orderId, errors, extra = {}) {
    return {
      row: row.row,
      customer_name: row.customer_name,
      customer_email: row.customer_email,
      order_date: row.order_date,
      total: row.total,
      status,
      customer_id: customerId,
      order_id: orderId,
      errors,
      ...extra,
    };
  }
}
