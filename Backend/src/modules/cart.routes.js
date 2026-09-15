import { Router } from "express";
import pool from "../database/connection.js";
// Guest carts are intentionally identified by a per-browser token, not an account.

const router = Router();
const getGuestToken = (req) => String(req.get("X-Guest-Cart") || "").trim();

function positiveInteger(value, field) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    const error = new Error(`${field} must be a positive whole number`);
    error.status = 400;
    throw error;
  }
  return number;
}

async function getOrCreateCart(guestToken) {
  if (!guestToken || guestToken.length > 100) throw new Error("A guest cart token is required");
  let [carts] = await pool.query("SELECT id FROM carts WHERE guest_token = ?", [guestToken]);
  if (carts.length === 0) {
    const [result] = await pool.query("INSERT INTO carts (guest_token) VALUES (?)", [guestToken]);
    return result.insertId;
  }
  return carts[0].id;
}

// GET /api/cart
router.get("/", async (req, res, next) => {
  try {
    const cartId = await getOrCreateCart(getGuestToken(req));
    const [items] = await pool.query(`
      SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock_quantity
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = ?
    `, [cartId]);
    res.json({ success: true, data: items });
  } catch (error) { next(error); }
});

// POST /api/cart/items
router.post("/items", async (req, res, next) => {
  try {
    const productId = positiveInteger(req.body.product_id, "product_id");
    const quantity = positiveInteger(req.body.quantity ?? 1, "quantity");
    const cartId = await getOrCreateCart(getGuestToken(req));

    const [products] = await pool.query("SELECT stock_quantity FROM products WHERE id = ?", [productId]);
    if (products.length === 0) return res.status(404).json({ success: false, message: "Product not found" });
    if (products[0].stock_quantity < quantity) return res.status(400).json({ success: false, message: "Not enough stock" });

    const [existing] = await pool.query("SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?", [cartId, productId]);
    if (existing.length > 0) {
      const newQuantity = existing[0].quantity + quantity;
      if (products[0].stock_quantity < newQuantity) return res.status(400).json({ success: false, message: "Not enough stock" });
      await pool.query("UPDATE cart_items SET quantity = ? WHERE id = ?", [newQuantity, existing[0].id]);
    } else {
      await pool.query("INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)", [cartId, productId, quantity]);
    }
    const [items] = await pool.query(`
      SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock_quantity
      FROM cart_items ci JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = ?
    `, [cartId]);
    res.json({ success: true, data: items });
  } catch (error) { next(error); }
});

// PATCH /api/cart/items/:id  (update quantity)
router.patch("/items/:id", async (req, res, next) => {
  try {
    const quantity = Number(req.body.quantity);
    const cartId = await getOrCreateCart(getGuestToken(req));

    if (!Number.isInteger(quantity)) {
      const error = new Error("quantity must be a whole number");
      error.status = 400;
      throw error;
    }

    if (quantity <= 0) {
      await pool.query("DELETE FROM cart_items WHERE id = ? AND cart_id = ?", [req.params.id, cartId]);
    } else {
      const [itemRows] = await pool.query("SELECT product_id FROM cart_items WHERE id = ? AND cart_id = ?", [req.params.id, cartId]);
      if (itemRows.length === 0) return res.status(404).json({ success: false, message: "Item not found" });
      const [products] = await pool.query("SELECT stock_quantity FROM products WHERE id = ?", [itemRows[0].product_id]);
      if (products[0].stock_quantity < quantity) return res.status(400).json({ success: false, message: "Not enough stock" });
      await pool.query("UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?", [quantity, req.params.id, cartId]);
    }

    const [items] = await pool.query(`
      SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock_quantity
      FROM cart_items ci JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = ?
    `, [cartId]);
    res.json({ success: true, data: items });
  } catch (error) { next(error); }
});

// DELETE /api/cart/items/:id
router.delete("/items/:id", async (req, res, next) => {
  try {
    const cartId = await getOrCreateCart(getGuestToken(req));
    await pool.query("DELETE FROM cart_items WHERE id = ? AND cart_id = ?", [req.params.id, cartId]);
    const [items] = await pool.query(`
      SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock_quantity
      FROM cart_items ci JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = ?
    `, [cartId]);
    res.json({ success: true, data: items });
  } catch (error) { next(error); }
});

export default router;
