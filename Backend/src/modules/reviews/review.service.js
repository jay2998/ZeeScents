import pool from "../../config/db.js";
import path from "path";

export class ReviewService {
  static async adminList() {
    const [reviews] = await pool.query(`SELECT r.*, p.name AS product_name,
      COALESCE(r.reviewer_name, NULLIF(CONCAT_WS(' ', u.first_name, u.last_name), '')) AS customer_name
      FROM reviews r JOIN products p ON p.id = r.product_id LEFT JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC`);
    return reviews;
  }

  static async screenshotPath(id) {
    const [[review]] = await pool.query("SELECT screenshot_path FROM reviews WHERE id = ?", [id]);
    if (!review?.screenshot_path) throw Object.assign(new Error("Review screenshot not found."), { status: 404 });
    return path.join(process.cwd(), "private_uploads", "reviews", path.basename(review.screenshot_path));
  }

  static async createAdmin({ product_id, reviewer_name, source, rating, comment, status, screenshot_path }) {
    const productId = Number(product_id);
    const stars = Number(rating);
    const name = String(reviewer_name || "").trim().slice(0, 160);
    const text = String(comment || "").trim();
    const allowedSources = ["instagram", "facebook", "whatsapp", "other"];
    if (!Number.isInteger(productId) || productId < 1) throw Object.assign(new Error("Choose a product."), { status: 400 });
    if (!name) throw Object.assign(new Error("Enter the reviewer's name."), { status: 400 });
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw Object.assign(new Error("Rating must be between 1 and 5."), { status: 400 });
    if (!text) throw Object.assign(new Error("Enter the review text."), { status: 400 });
    const reviewSource = allowedSources.includes(source) ? source : null;
    if (!reviewSource) throw Object.assign(new Error("Choose where the review came from."), { status: 400 });
    const reviewStatus = ["pending", "approved"].includes(status) ? status : "pending";
    const [product] = await pool.query("SELECT id FROM products WHERE id = ?", [productId]);
    if (!product.length) throw Object.assign(new Error("Product not found."), { status: 404 });
    const [result] = await pool.query(
      `INSERT INTO reviews (user_id, reviewer_name, source, screenshot_path, product_id, rating, comment, status)
       VALUES (NULL, ?, ?, ?, ?, ?, ?, ?)`,
      [name, reviewSource, screenshot_path || null, productId, stars, text, reviewStatus]
    );
    return result.insertId;
  }

  static async updateStatus(id, status) {
    if (!["pending", "approved", "flagged"].includes(status)) {
      const err = new Error("Invalid review status");
      err.status = 400;
      throw err;
    }
    await pool.query("UPDATE reviews SET status = ? WHERE id = ?", [status, id]);
  }

  static async forProduct(productId) {
    const [reviews] = await pool.query(`
      SELECT r.id, r.rating, r.comment, r.source, r.created_at,
             COALESCE(r.reviewer_name, CONCAT_WS(' ', u.first_name, u.last_name)) AS reviewer_name
      FROM reviews r LEFT JOIN users u ON r.user_id = u.id
      WHERE r.product_id = ? AND r.status = 'approved'
      ORDER BY r.created_at DESC
    `, [productId]);

    const [avg] = await pool.query(
      "SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews FROM reviews WHERE product_id = ? AND status = 'approved'", [productId]
    );

    return {
      reviews,
      summary: { avg_rating: parseFloat(avg[0].avg_rating || 0).toFixed(1), total_reviews: avg[0].total_reviews },
    };
  }

  static async featured(limit = 12) {
    const safeLimit = Math.max(1, Math.min(30, Number(limit) || 12));
    const [reviews] = await pool.query(
      `SELECT r.id, r.rating, r.comment, r.source, r.created_at, p.name AS product_name,
              COALESCE(r.reviewer_name, CONCAT_WS(' ', u.first_name, u.last_name)) AS reviewer_name
       FROM reviews r JOIN products p ON p.id = r.product_id LEFT JOIN users u ON u.id = r.user_id
       WHERE r.status = 'approved' AND r.comment IS NOT NULL AND r.comment <> ''
       ORDER BY r.created_at DESC LIMIT ?`, [safeLimit]
    );
    return reviews;
  }

  static async create(userId, { product_id, rating, comment }) {
    if (!rating || rating < 1 || rating > 5) {
      const err = new Error("Rating must be between 1 and 5");
      err.status = 400;
      throw err;
    }

    // Only customers who actually bought (and received/kept) the product can review it.
    const [purchased] = await pool.query(`
      SELECT oi.id FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'cancelled'
      LIMIT 1
    `, [userId, product_id]);

    if (purchased.length === 0) {
      const err = new Error("You can only review products you have purchased");
      err.status = 403;
      throw err;
    }

    try {
      const [result] = await pool.query(
        "INSERT INTO reviews (user_id, product_id, rating, comment) VALUES (?, ?, ?, ?)",
        [userId, product_id, rating, comment]
      );
      return result.insertId;
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        const err = new Error("You have already reviewed this product");
        err.status = 400;
        throw err;
      }
      throw error;
    }
  }

  static async createGuest({ product_id, reviewer_name, reviewer_email, rating, comment }) {
    const productId = Number(product_id);
    const stars = Number(rating);
    const name = String(reviewer_name || "").trim().slice(0, 160);
    const email = String(reviewer_email || "").trim().toLowerCase().slice(0, 255);
    const text = String(comment || "").trim().slice(0, 5000);
    if (!Number.isInteger(productId) || productId < 1) throw Object.assign(new Error("Choose a valid product."), { status: 400 });
    if (!name) throw Object.assign(new Error("Enter your name."), { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Object.assign(new Error("Enter a valid email address."), { status: 400 });
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw Object.assign(new Error("Rating must be between 1 and 5."), { status: 400 });
    if (!text) throw Object.assign(new Error("Write a few words about the product."), { status: 400 });

    const [product] = await pool.query("SELECT id FROM products WHERE id = ?", [productId]);
    if (!product.length) throw Object.assign(new Error("Product not found."), { status: 404 });
    const [purchased] = await pool.query(
      `SELECT oi.id FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE LOWER(o.email) = ? AND oi.product_id = ? AND o.status <> 'cancelled'
       LIMIT 1`,
      [email, productId]
    );
    if (!purchased.length) throw Object.assign(new Error("We couldn't find an order for this product with that email address."), { status: 403 });

    const [existing] = await pool.query(
      `SELECT r.id FROM reviews r LEFT JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? AND (LOWER(r.reviewer_email) = ? OR LOWER(u.email) = ?)
       LIMIT 1`,
      [productId, email, email]
    );
    if (existing.length) throw Object.assign(new Error("A review for this product has already been submitted with that email."), { status: 409 });

    try {
      const [result] = await pool.query(
        `INSERT INTO reviews (user_id, reviewer_name, reviewer_email, source, product_id, rating, comment, status)
         VALUES (NULL, ?, ?, 'website', ?, ?, ?, 'pending')`,
        [name, email, productId, stars, text]
      );
      return result.insertId;
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") throw Object.assign(new Error("A review for this product has already been submitted with that email."), { status: 409 });
      throw error;
    }
  }

  static async remove(id, user) {
    if (user.role === "admin") {
      await pool.query("DELETE FROM reviews WHERE id = ?", [id]);
    } else {
      await pool.query("DELETE FROM reviews WHERE id = ? AND user_id = ?", [id, user.id]);
    }
  }
}
