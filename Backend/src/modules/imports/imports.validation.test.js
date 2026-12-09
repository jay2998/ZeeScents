import { test } from "node:test";
import assert from "node:assert/strict";
import { ImportService } from "./imports.service.js";

// Row shape produced by parseFile: keys are normalized header names.
const row = (overrides = {}) => ({
  customer_name: "Ayesha Khan",
  customer_email: "ayesha.khan@example.com",
  customer_phone: "03001234567",
  order_date: "2026-01-15",
  order_reference: "ORD-2001",
  sku: "noir-oud-eau-de-parfum",
  quantity: "2",
  price: "8900",
  total: "17800",
  payment_method: "cod",
  payment_status: "paid",
  fulfillment_status: "shipped",
  carrier: "TCS",
  tracking_number: "TCS123456789",
  address_line1: "12-A Khayaban-e-Shahbaz",
  city: "Karachi",
  state: "Sindh",
  postal_code: "75600",
  country: "Pakistan",
  ...overrides,
});

const HEADER = Object.keys(row());

const errorsFor = (overrides) => ImportService.validateRow(HEADER, row(overrides), 2).errors;

test("a well-formed row passes validation", () => {
  const result = ImportService.validateRow(HEADER, row(), 2);
  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
  assert.equal(result.total, 17800);
  assert.equal(result.items.length, 1);
  assert.deepEqual(result.items[0], { sku: "noir-oud-eau-de-parfum", quantity: 2, price: 8900 });
});

test("customer name is required", () => {
  assert.ok(errorsFor({ customer_name: "" }).some((e) => /name is required/i.test(e)));
  assert.ok(errorsFor({ customer_name: "   " }).some((e) => /name is required/i.test(e)));
});

test("email must look like an email", () => {
  assert.ok(errorsFor({ customer_email: "not-an-email" }).some((e) => /invalid email/i.test(e)));
  assert.ok(errorsFor({ customer_email: "" }).some((e) => /email is required|required/i.test(e)));
});

test("order date must be YYYY-MM-DD", () => {
  assert.ok(errorsFor({ order_date: "15/01/2026" }).some((e) => /YYYY-MM-DD/.test(e)));
  assert.ok(errorsFor({ order_date: "2026-1-5" }).some((e) => /YYYY-MM-DD/.test(e)));
  assert.deepEqual(errorsFor({ order_date: "2026-01-15" }), []);
});

test("payment method is restricted to the supported gateways", () => {
  const errors = errorsFor({ payment_method: "bitcoin" });
  assert.ok(errors.some((e) => /cod, jazzcash, easypaisa/.test(e)));
  assert.deepEqual(errorsFor({ payment_method: "JazzCash" }), []);
});

test("shipping without a courier is rejected", () => {
  const errors = errorsFor({ carrier: "", tracking_number: "" });
  assert.ok(errors.some((e) => /courier is required/i.test(e)));
});

test("tracking is required for shipped orders unless own delivery", () => {
  const ownDelivery = errorsFor({ carrier: "Own delivery", tracking_number: "" });
  assert.deepEqual(ownDelivery, []);
  const noTracking = errorsFor({ carrier: "TCS", tracking_number: "" });
  assert.ok(noTracking.some((e) => /tracking number is required/i.test(e)));
});

test("quantity must be a positive whole number", () => {
  assert.ok(errorsFor({ quantity: "zero" }).some((e) => /quantity must be a whole number/i.test(e)));
  assert.ok(errorsFor({ quantity: "0" }).some((e) => /quantity must be a whole number/i.test(e)));
  assert.ok(errorsFor({ quantity: "1.5" }).some((e) => /quantity must be a whole number/i.test(e)));
});

test("total and price must be valid non-negative numbers", () => {
  assert.ok(errorsFor({ total: "free" }).some((e) => /total must be a valid number/i.test(e)));
  assert.ok(errorsFor({ price: "-5" }).some((e) => /price must be a valid number/i.test(e)));
});

test("multiple line items are read from pipe-separated columns", () => {
  const result = ImportService.validateRow(HEADER, row({
    sku: "velvet-rose-extrait|amber-santal-eau-de-parfum",
    quantity: "1|2",
    price: "10500|9500",
  }), 4);
  assert.deepEqual(result.errors, []);
  assert.equal(result.items.length, 2);
  assert.equal(result.items[1].sku, "amber-santal-eau-de-parfum");
  assert.equal(result.items[1].quantity, 2);
});

test("trailing empty list fields are ignored, not treated as missing items", () => {
  const result = ImportService.validateRow(HEADER, row({
    sku: "noir-oud-eau-de-parfum|",
    quantity: "1|",
    price: "8900|",
  }), 2);
  assert.deepEqual(result.errors, []);
  assert.equal(result.items.length, 1);
});

test("a short quantity list is reported for the item it leaves empty", () => {
  const errors = errorsFor({
    sku: "noir-oud-eau-de-parfum|velvet-rose-extrait",
    quantity: "1",
    price: "8900|10500",
  });
  assert.ok(errors.some((e) => /Item 2: quantity must be a whole number/i.test(e)));
});

test("money columns tolerate thousands separators", () => {
  const result = ImportService.validateRow(HEADER, row({ total: "17,800" }), 2);
  assert.deepEqual(result.errors, []);
  assert.equal(result.total, 17800);
});

test("splitName stores the first word as the first name", () => {
  assert.deepEqual(ImportService.splitName("Ayesha Khan"), { first: "Ayesha", last: "Khan" });
  assert.deepEqual(ImportService.splitName("  Usama  Arif  "), { first: "Usama", last: "Arif" });
  assert.deepEqual(ImportService.splitName("Sana"), { first: "Sana", last: "" });
  assert.deepEqual(ImportService.splitName(""), { first: "", last: "" });
});

test("splitName truncates to the column limits", () => {
  const long = "a".repeat(200);
  const parts = ImportService.splitName(`${long} ${long}`);
  assert.equal(parts.first.length, 80);
  assert.equal(parts.last.length, 80);
});
