// Shared CSV helpers for the "Import Customers CSV" feature. The column names
// and validation rules mirror the backend import service so the preview the
// administrator sees is accurate before anything is written.

export const REQUIRED_COLUMNS = [
  "customer_name",
  "customer_email",
  "order_date",
  "sku",
  "quantity",
  "price",
  "total",
  "payment_method",
  "payment_status",
  "fulfillment_status",
];

export const OPTIONAL_COLUMNS = [
  "customer_phone",
  "order_reference",
  "address_line1",
  "address_line2",
  "city",
  "state",
  "postal_code",
  "country",
  "carrier",
  "tracking_number",
];

// Column -> { label, example, required, note } — drives both the template and
// the "what each column means" help panel in the import modal.
export const COLUMN_DEFS = [
  { key: "customer_name", label: "Customer name", required: true, example: "Ayesha Khan", note: "Full name; first word is stored as the first name, the rest as the last name." },
  { key: "customer_email", label: "Customer email", required: true, example: "ayesha@example.com", note: "Existing customers are matched by email first." },
  { key: "customer_phone", label: "Customer phone", required: false, example: "03001234567", note: "Used to match a customer when the email isn't found, and saved on the order." },
  { key: "order_date", label: "Order date", required: true, example: "2026-01-15", note: "YYYY-MM-DD. Becomes the order's placed date." },
  { key: "order_reference", label: "Order reference", required: false, example: "ORD-1001", note: "Groups rows into one order (multi-item orders). Leave blank to group by email + date + total." },
  { key: "sku", label: "Product SKU(s)", required: true, example: "oud-oud-100ml", note: "Product slug. Multiple items: pipe-separated, e.g. oud-oud-100ml|floral-dew-50ml." },
  { key: "quantity", label: "Quantity(ies)", required: true, example: "2", note: "Whole number of 1 or more. Pipe-separated for multiple items." },
  { key: "price", label: "Price(ies)", required: true, example: "12000", note: "Unit price at purchase. Pipe-separated for multiple items." },
  { key: "total", label: "Order total", required: true, example: "24400", note: "Total amount paid for the order." },
  { key: "payment_method", label: "Payment method", required: true, example: "cod", note: "cod, jazzcash or easypaisa." },
  { key: "payment_status", label: "Payment status", required: true, example: "paid", note: "pending, submitted, paid, failed, refunded or partially_refunded." },
  { key: "fulfillment_status", label: "Fulfillment status", required: true, example: "shipped", note: "pending, processing, shipped, delivered or cancelled. shipped/delivered require a courier." },
  { key: "carrier", label: "Courier", required: false, example: "TCS", note: "Required for shipped or delivered orders. Use 'Own delivery' when there is no tracking number." },
  { key: "tracking_number", label: "Tracking number", required: false, example: "TCS123456789", note: "Required for shipped/delivered orders unless the courier is 'Own delivery'." },
  { key: "address_line1", label: "Address line 1", required: false, example: "12-A, Khayaban-e-Shahbaz", note: "Blank optional fields keep existing values unless 'Clear blank fields' is checked." },
  { key: "address_line2", label: "Address line 2", required: false, example: "Block 9", note: "" },
  { key: "city", label: "City", required: false, example: "Karachi", note: "" },
  { key: "state", label: "State / province", required: false, example: "Sindh", note: "" },
  { key: "postal_code", label: "Postal code", required: false, example: "75600", note: "" },
  { key: "country", label: "Country", required: false, example: "Pakistan", note: "" },
];

const PAYMENT_METHODS = ["cod", "jazzcash", "easypaisa"];
const PAYMENT_STATUSES = ["pending", "submitted", "paid", "failed", "refunded", "partially_refunded", "refund_due"];
const FULFILLMENT_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];
const COURIERS = ["TCS", "Leopards", "M&P", "PostEx", "Trax", "Call Courier", "BlueEx", "Rider", "Pakistan Post", "Own delivery"];

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const normalizeHeader = (cell) =>
  String(cell || "")
    .trim()
    .replace(/\uFEFF/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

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

// Parses uploaded CSV text into { header: string[], rows: Record<string, string>[] }.
// Lines starting with "#" (as in the downloaded template) are treated as comments.
export const parseCsv = (text) => {
  const rawRows = parseCsvText(text);
  let header = null;
  const dataRows = [];
  for (const raw of rawRows) {
    if (raw.every((cell) => cell === "")) continue;
    if (String(raw[0] || "").trim().startsWith("#")) continue;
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

const normalizePhone = (value) => {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return (raw.startsWith("+") ? "+" : "") + digits;
};

const parseMoney = (value) => {
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
};

const parseIntSafe = (value) => {
  const n = Number(String(value).trim());
  return Number.isFinite(n) && Number.isInteger(n) ? n : null;
};

const splitList = (value) => String(value || "").split("|").map((v) => v.trim()).filter(Boolean);

// Client-side pre-validation so the administrator sees problems immediately.
// The backend repeats and authoritatively enforces every rule.
export const validateCsvRows = ({ header, rows }) => {
  const missing = REQUIRED_COLUMNS.filter((key) => !header.includes(key));
  if (missing.length) {
    return { fileError: `Missing required columns: ${missing.join(", ")}.` };
  }
  const results = rows.map((raw, index) => {
    const rowNumber = index + 2;
    const get = (key) => String(raw[key] || "").trim();
    const errors = [];

    const customer_name = get("customer_name");
    const customer_email = get("customer_email").toLowerCase();
    const customer_phone = get("customer_phone");
    const order_date = get("order_date");
    const payment_method = get("payment_method").toLowerCase();
    const payment_status = get("payment_status").toLowerCase();
    const fulfillment_status = get("fulfillment_status").toLowerCase().replace(/\s+/g, "_");
    const carrier = get("carrier");
    const tracking_number = get("tracking_number");

    if (!customer_name) errors.push("Customer name is required.");
    if (!customer_email) errors.push("Customer email is required.");
    else if (!EMAIL_RE.test(customer_email)) errors.push("Invalid email address.");

    if (customer_phone && !normalizePhone(customer_phone)) errors.push("Invalid phone number.");

    if (!order_date) errors.push("Order date is required.");
    else if (!DATE_RE.test(order_date)) errors.push("Order date must be YYYY-MM-DD.");

    if (!payment_method || !PAYMENT_METHODS.includes(payment_method)) errors.push(`Payment method must be ${PAYMENT_METHODS.join(", ")}.`);
    if (!payment_status || !PAYMENT_STATUSES.includes(payment_status)) errors.push(`Payment status must be ${PAYMENT_STATUSES.join(", ")}.`);
    if (!FULFILLMENT_STATUSES.includes(fulfillment_status)) errors.push(`Fulfillment status must be ${FULFILLMENT_STATUSES.join(", ")}.`);

    if ((fulfillment_status === "shipped" || fulfillment_status === "delivered")) {
      if (!carrier) errors.push("Courier is required for shipped or delivered orders.");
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
      if (!qty || qty < 1) errors.push(`Item ${i + 1}: quantity must be 1 or more.`);
      if (price === null || price < 0) errors.push(`Item ${i + 1}: price must be 0 or more.`);
      items.push({ sku, quantity: qty, price });
    }

    const total = parseMoney(get("total"));
    if (total === null || total < 0) errors.push("Total must be 0 or more.");

    return {
      row: rowNumber,
      ...raw,
      customer_name,
      customer_email,
      customer_phone,
      order_date,
      fulfillment_status,
      payment_method,
      payment_status,
      carrier,
      tracking_number,
      items,
      total,
      errors,
      valid: !errors.length,
    };
  });

  return { results };
};

// Downloadable template: commented notes, required-column header, two example rows
// (one single-item, one multi-item).
export const generateTemplateCsv = () => {
  const header = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS];
  const escape = (value) => {
    const text = String(value === null || value === undefined ? "" : value);
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const lines = [
    "# ZeeScents — Import Customers CSV template",
    "# Columns marked (required) in the import modal must appear in every row; all other columns are optional.",
    "# Leave an optional column blank to keep the existing value unchanged (unless 'Clear blank fields' is checked).",
    "# Multiple items in one order: use pipe-separated lists in sku / quantity / price, and repeat the same order reference.",
    "",
    header.map(escape).join(","),
    [
      "Ayesha Khan", "ayesha@example.com", "2026-01-15", "oud-oud-100ml", "2", "12000", "24400", "cod", "paid", "shipped", "03001234567", "ORD-1001",
      "12-A, Khayaban-e-Shahbaz", "Block 9", "Karachi", "Sindh", "75600", "Pakistan", "TCS", "TCS123456789",
    ].map(escape).join(","),
    [
      "Bilal Ahmed", "bilal@example.com", "2026-01-16", "floral-dew-50ml|citrus-zest-30ml", "1|3", "6500|2200", "13100", "jazzcash", "pending", "processing", "03123456789", "ORD-1002",
      "44 Canal Road", "", "Lahore", "Punjab", "54000", "Pakistan", "Own delivery", "",
    ].map(escape).join(","),
  ];
  return lines.join("\n");
};

export const downloadTemplate = () => {
  const csv = generateTemplateCsv();
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "zeescents-customers-import-template.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const generateErrorReportCsv = (results) => {
  const failed = results.filter((r) => r.status === "failed");
  const header = ["Row", "Customer", "Email", "Order date", "Total", "Errors"];
  const escape = (value) => {
    const text = String(value === null || value === undefined ? "" : value);
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const lines = [
    header.map(escape).join(","),
    ...failed.map((r) => [r.row, r.customer_name, r.customer_email, r.order_date, r.total, r.errors.join("; ")].map(escape).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "zeescents-import-errors.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
