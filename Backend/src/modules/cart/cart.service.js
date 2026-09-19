import pool from "../../config/db.js";
import { withTransaction } from "../../utils/transaction.js";
import { computeFinalPrice } from "../../utils/discount.js";

export class CartService {
  // Get-or-create is a single atomic upsert: a first visit fires several
  // cart requests at once, and a plain "SELECT, then INSERT if missing" let
  // two of them both insert (one failing on the unique key). With
  // ON DUPLICATE KEY … LAST_INSERT_ID(id), the loser just gets the existing
  // cart's id. Relies on the unique keys on carts.guest_token and (from
  // migration 020) carts.user_id.
  static async getOrCreateGuestCart(guestToken) {
    if (!guestToken || guestToken.length > 100) throw new Error("A guest cart token is required");
    const [carts] = await pool.query("SELECT id FROM carts WHERE guest_token = ?", [guestToken]);
    if (carts.length) return carts[0].id;
    const [result] = await pool.query(
      "INSERT INTO carts (guest_token) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
      [guestToken]
    );
    return result.insertId;
  }

  static async getOrCreateUserCart(userId) {
    const [carts] = await pool.query("SELECT id FROM carts WHERE user_id = ?", [userId]);
    if (carts.length) return carts[0].id;
    const [result] = await pool.query(
      "INSERT INTO carts (user_id) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
      [userId]
    );
    return result.insertId;
  }

  static async getCartId(guestToken, userId) {
    if (userId) return this.getOrCreateUserCart(userId);
    return this.getOrCreateGuestCart(guestToken);
  }

  static async getCartItems(cartId) {
    const [items] = await pool.query(`
      SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.slug, p.price, p.discount_type, p.discount_value, p.image_url, p.stock_quantity
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = ?
    `, [cartId]);
    // `price` becomes the price the customer actually pays (discount
    // applied) — the same number checkout will charge — with the original
    // kept as `original_price` so the UI can show a struck-through price.
    return items.map((item) => {
      const original = Number(item.price);
      const price = computeFinalPrice(original, item.discount_type, item.discount_value);
      return { ...item, original_price: original, price, has_discount: price < original };
    });
  }

  // Adding to the bag is one atomic upsert, then a check of the resulting
  // quantity — all in a transaction. Two quick "Add to bag" clicks used to
  // read the same old quantity and overwrite each other (or collide on the
  // unique (cart_id, product_id) key); now they're applied one after the
  // other. Adding doesn't reserve stock — checkout re-checks it under lock.
  static async addItem(cartId, productId, quantity = 1) {
    await withTransaction(async (connection) => {
      const [products] = await connection.query("SELECT name, stock_quantity, status FROM products WHERE id = ?", [productId]);
      const product = products[0];
      if (!product || product.status !== "active") {
        throw Object.assign(new Error("This product is no longer available"), { status: 404 });
      }

      await connection.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
        [cartId, productId, quantity]
      );
      const [[line]] = await connection.query(
        "SELECT quantity FROM cart_items WHERE cart_id = ? AND product_id = ?",
        [cartId, productId]
      );
      if (line.quantity > product.stock_quantity) {
        const message = product.stock_quantity > 0
          ? `Only ${product.stock_quantity} of "${product.name}" available`
          : `"${product.name}" is sold out`;
        throw Object.assign(new Error(message), { status: 409 }); // rolls the upsert back
      }
    });
  }

  static async updateItem(cartId, itemId, quantity) {
    if (quantity <= 0) {
      await pool.query("DELETE FROM cart_items WHERE id = ? AND cart_id = ?", [itemId, cartId]);
      return;
    }

    const [itemRows] = await pool.query("SELECT product_id FROM cart_items WHERE id = ? AND cart_id = ?", [itemId, cartId]);
    if (itemRows.length === 0) {
      const error = new Error("Item not found");
      error.status = 404;
      throw error;
    }

    const [products] = await pool.query("SELECT stock_quantity FROM products WHERE id = ?", [itemRows[0].product_id]);
    if (products[0].stock_quantity < quantity) {
      const error = new Error("Not enough stock");
      error.status = 400;
      throw error;
    }

    await pool.query("UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?", [quantity, itemId, cartId]);
  }

  static async removeItem(cartId, itemId) {
    await pool.query("DELETE FROM cart_items WHERE id = ? AND cart_id = ?", [itemId, cartId]);
  }

  static async mergeGuestCartIntoUserCart(guestToken, userId) {
    if (!guestToken || !userId) return;

    const [guestCarts] = await pool.query("SELECT id FROM carts WHERE guest_token = ?", [guestToken]);
    if (guestCarts.length === 0) return; // No guest cart to merge
    const guestCartId = guestCarts[0].id;

    const userCartId = await this.getOrCreateUserCart(userId);

    if (guestCartId === userCartId) return; // Should not happen, but just in case

    // Get all items from guest cart
    const guestItems = await this.getCartItems(guestCartId);
    
    // Add each to user cart (handling duplicates via addItem logic or directly)
    for (const item of guestItems) {
      try {
        await this.addItem(userCartId, item.product_id, item.quantity);
      } catch (err) {
        // Ignore "Not enough stock" during merge if stock is short, just skip that item
        console.warn(`Could not merge item ${item.product_id}:`, err.message);
      }
    }

    // Delete the old guest cart
    await pool.query("DELETE FROM carts WHERE id = ?", [guestCartId]);
  }
}
