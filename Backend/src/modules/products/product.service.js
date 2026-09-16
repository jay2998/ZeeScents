import pool from "../../config/db.js";

export class ProductService {
  static async getPublicProducts({ search, category, min_price, max_price, page, limit, sort }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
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

    return {
      products,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    };
  }

  static async getAllAdminProducts() {
    const [products] = await pool.query(`
      SELECT p.*, c.name AS category_name 
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id 
      ORDER BY p.created_at DESC
    `);
    return products;
  }

  static async getProductBySlug(slug) {
    const [products] = await pool.query(`
      SELECT p.*, c.name as category_name, c.slug as category_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.slug = ?
    `, [slug]);
    
    if (products.length === 0) {
      const error = new Error("Product not found");
      error.status = 404;
      throw error;
    }
    return products[0];
  }

  static async createProduct(data) {
    const { name, slug, description, price, stock_quantity, status, image_url, category_id } = data;
    const [result] = await pool.query(
      "INSERT INTO products (name, slug, description, price, stock_quantity, status, image_url, category_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [name, slug, description, price, stock_quantity || 0, status || 'active', image_url, category_id || null]
    );

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM products p
       LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
      [result.insertId]
    );
    return rows[0];
  }

  static async updateProduct(id, data) {
    const { name, slug, description, price, stock_quantity, status, image_url, category_id } = data;
    
    await pool.query(
      "UPDATE products SET name=?, slug=?, description=?, price=?, stock_quantity=?, status=?, image_url=?, category_id=? WHERE id=?",
      [name, slug, description, price, stock_quantity, status, image_url, category_id || null, id]
    );

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM products p
       LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
      [id]
    );
    
    if (rows.length === 0) {
      const error = new Error("Product not found");
      error.status = 404;
      throw error;
    }
    return rows[0];
  }

  static async deleteProduct(id) {
    const [result] = await pool.query("DELETE FROM products WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      const error = new Error("Product not found");
      error.status = 404;
      throw error;
    }
    return true;
  }
}
