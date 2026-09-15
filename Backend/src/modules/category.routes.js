import { Router } from "express";
import pool from "../database/connection.js";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware.js";

const router = Router();

// Public: List all categories
router.get("/", async (req, res, next) => {
  try {
    const [categories] = await pool.query("SELECT * FROM categories ORDER BY name ASC");
    res.json({ success: true, data: categories });
  } catch (error) { next(error); }
});

// Admin: Create category
router.post("/", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { name, slug, description } = req.body;
    const [result] = await pool.query(
      "INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)",
      [name, slug, description || null]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(400).json({ success: false, message: "Category already exists" });
    next(error);
  }
});

// Admin: Update category
router.put("/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { name, slug, description } = req.body;
    await pool.query("UPDATE categories SET name=?, slug=?, description=? WHERE id=?", [name, slug, description, req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

// Admin: Delete category
router.delete("/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await pool.query("DELETE FROM categories WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
