import pool from "../../config/db.js";

export class CartService {
  static async getOrCreateGuestCart(guestToken) {
    if (!guestToken || guestToken.length > 100) throw new Error("A guest cart token is required");
    let [carts] = await pool.query("SELECT id FROM carts WHERE guest_token = ?", [guestToken]);
    if (carts.length === 0) {
      const [result] = await pool.query("INSERT INTO carts (guest_token) VALUES (?)", [guestToken]);
      return result.insertId;
    }
    return carts[0].id;
  }

  static async getOrCreateUserCart(userId) {
    let [carts] = await pool.query("SELECT id FROM carts WHERE user_id = ?", [userId]);
    if (carts.length === 0) {
      const [result] = await pool.query("INSERT INTO carts (user_id) VALUES (?)", [userId]);
      return result.insertId;
    }
    return carts[0].id;
  }

  static async getCartId(guestToken, userId) {
    if (userId) return this.getOrCreateUserCart(userId);
    return this.getOrCreateGuestCart(guestToken);
  }

  static async getCartItems(cartId) {
    const [items] = await pool.query(`
      SELECT ci.id, ci.quantity, p.id as product_id, p.name, p.price, p.image_url, p.stock_quantity
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = ?
    `, [cartId]);
    return items;
  }

  static async addItem(cartId, productId, quantity = 1) {
    const [products] = await pool.query("SELECT stock_quantity FROM products WHERE id = ?", [productId]);
    if (products.length === 0) {
      const error = new Error("Product not found");
      error.status = 404;
      throw error;
    }
    if (products[0].stock_quantity < quantity) {
      const error = new Error("Not enough stock");
      error.status = 400;
      throw error;
    }

    const [existing] = await pool.query("SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?", [cartId, productId]);
    if (existing.length > 0) {
      const newQuantity = existing[0].quantity + quantity;
      if (products[0].stock_quantity < newQuantity) {
        const error = new Error("Not enough stock");
        error.status = 400;
        throw error;
      }
      await pool.query("UPDATE cart_items SET quantity = ? WHERE id = ?", [newQuantity, existing[0].id]);
    } else {
      await pool.query("INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)", [cartId, productId, quantity]);
    }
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
