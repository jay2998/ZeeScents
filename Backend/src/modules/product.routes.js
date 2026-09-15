import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";
import multer from "multer";
import path from "path";

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

const router = Router();

// ========================================
// PUBLIC: List active products with search, filter, pagination
// ========================================
router.get("/", async (req, res, next) => {
  try {
    const { search, category, min_price, max_price, page = 1, limit = 20, sort } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const offset = (pageNum - 1) * limitNum;

    let where = ["p.status = 'active'"];
    let params = [];

    if (search) {
      where.push("(p.name LIKE ? OR p.description LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category) {
      where.push("c.slug = ?");
      params.push(category);
    }
    if (min_price) {
      where.push("p.price >= ?");
      params.push(parseFloat(min_price));
    }
    if (max_price) {
      where.push("p.price <= ?");
      params.push(parseFloat(max_price));
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    let orderBy = "p.created_at DESC";
    if (sort === "price_asc") orderBy = "p.price ASC";
    else if (sort === "price_desc") orderBy = "p.price DESC";
    else if (sort === "name") orderBy = "p.name ASC";

    const countQuery = `SELECT COUNT(*) as total FROM products p LEFT JOIN categories c ON p.category_id = c.id ${whereClause}`;
    const [countResult] = await pool.query(countQuery, params);
    const total = countResult[0].total;

    const dataQuery = `
      SELECT p.*, c.name as category_name, c.slug as category_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `;
    const [products] = await pool.query(dataQuery, [...params, limitNum, offset]);

    res.json({
      success: true,
      data: products,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) { next(error); }
});

// ========================================
// PUBLIC: Get product by slug
// ========================================
router.get("/:slug", async (req, res, next) => {
  try {
    const [products] = await pool.query(`
      SELECT p.*, c.name as category_name, c.slug as category_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.slug = ?
    `, [req.params.slug]);
    if (products.length === 0) return res.status(404).json({ success: false, message: "Product not found" });
    res.json({ success: true, data: products[0] });
  } catch (error) { next(error); }
});

// ========================================
// ADMIN: Create product
// ========================================
router.post("/", requireAuth, requireAdmin, upload.single("image"), async (req, res, next) => {
  try {
    const { name, slug, description, price, stock_quantity, status, category_id } = req.body;
    const image_url = req.file ? `/uploads/${req.file.filename}` : req.body.image_url;

    const [result] = await pool.query(
      "INSERT INTO products (name, slug, description, price, stock_quantity, status, image_url, category_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [name, slug, description, price, stock_quantity || 0, status || 'active', image_url, category_id || null]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (error) { next(error); }
});

// ========================================
// ADMIN: Update product
// ========================================
router.put("/:id", requireAuth, requireAdmin, upload.single("image"), async (req, res, next) => {
  try {
    const { name, slug, description, price, stock_quantity, status, category_id } = req.body;
    let image_url = req.body.image_url;
    if (req.file) image_url = `/uploads/${req.file.filename}`;

    await pool.query(
      "UPDATE products SET name=?, slug=?, description=?, price=?, stock_quantity=?, status=?, image_url=?, category_id=? WHERE id=?",
      [name, slug, description, price, stock_quantity, status, image_url, category_id || null, req.params.id]
    );
    res.json({ success: true });
  } catch (error) { next(error); }
});

// ========================================
// ADMIN: Delete product (soft delete)
// ========================================
router.delete("/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await pool.query("UPDATE products SET status = 'archived' WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
