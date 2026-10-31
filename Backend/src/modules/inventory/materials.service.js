import pool from "../../config/db.js";
import { withTransaction } from "../../utils/transaction.js";

const httpError = (message, status = 400) => Object.assign(new Error(message), { status });
const quantity = (value) => Number(Number(value).toFixed(3));

function validateMaterial(body, includeStock = false) {
  const name = String(body.name || "").trim().slice(0, 180);
  const unit = String(body.unit || "").trim().slice(0, 24);
  const description = String(body.description || "").trim().slice(0, 500) || null;
  const threshold = Number(body.low_stock_threshold ?? 0);
  const unitCost = Number(body.unit_cost ?? 0);
  const opening = Number(body.quantity ?? 0);
  if (!name) throw httpError("Enter a material name.");
  if (!unit) throw httpError("Enter a stock unit, such as g, ml or pcs.");
  if (![threshold, unitCost, ...(includeStock ? [opening] : [])].every(Number.isFinite) || threshold < 0 || unitCost < 0 || (includeStock && opening < 0)) {
    throw httpError("Stock, threshold and unit cost must be valid non-negative numbers.");
  }
  return { name, unit, description, threshold: quantity(threshold), unitCost: Number(unitCost.toFixed(2)), opening: quantity(opening) };
}

export class MaterialsService {
  static async list() {
    const [rows] = await pool.query(
      `SELECT id, name, description, unit, quantity, low_stock_threshold, unit_cost, is_active, created_at, updated_at
       FROM materials WHERE is_active = TRUE ORDER BY name`
    );
    return rows.map((row) => ({
      ...row,
      quantity: Number(row.quantity),
      low_stock_threshold: Number(row.low_stock_threshold),
      unit_cost: Number(row.unit_cost),
      stock_value: Number((Number(row.quantity) * Number(row.unit_cost)).toFixed(2)),
      level: Number(row.quantity) <= 0 ? "out_of_stock" : Number(row.quantity) <= Number(row.low_stock_threshold) ? "low_stock" : "in_stock",
    }));
  }

  static async create(body, adminId) {
    const item = validateMaterial(body, true);
    return withTransaction(async (connection) => {
      const [result] = await connection.query(
        `INSERT INTO materials (name, description, unit, quantity, low_stock_threshold, unit_cost)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [item.name, item.description, item.unit, item.opening, item.threshold, item.unitCost]
      );
      await connection.query(
        `INSERT INTO material_movements (material_id, type, quantity_change, quantity_after, unit_cost, reason, note, created_by)
         VALUES (?, 'opening', ?, ?, ?, 'opening', 'Opening balance', ?)`,
        [result.insertId, item.opening, item.opening, item.unitCost, adminId || null]
      );
      return this.get(result.insertId, connection);
    });
  }

  static async update(id, body) {
    const item = validateMaterial(body);
    const [result] = await pool.query(
      `UPDATE materials SET name = ?, description = ?, unit = ?, low_stock_threshold = ?, unit_cost = ?
       WHERE id = ? AND is_active = TRUE`,
      [item.name, item.description, item.unit, item.threshold, item.unitCost, id]
    );
    if (!result.affectedRows) throw httpError("Material not found.", 404);
    return this.get(id);
  }

  static async adjust(id, body, adminId) {
    const delta = quantity(Number(body.delta));
    const reason = String(body.reason || "count_correction").trim().slice(0, 80);
    const note = String(body.note || "").trim().slice(0, 255) || null;
    if (!Number.isFinite(delta) || delta === 0) throw httpError("Enter a non-zero quantity adjustment.");
    return withTransaction(async (connection) => {
      const [[material]] = await connection.query("SELECT * FROM materials WHERE id = ? AND is_active = TRUE FOR UPDATE", [id]);
      if (!material) throw httpError("Material not found.", 404);
      const next = quantity(Number(material.quantity) + delta);
      if (next < 0) throw httpError("This adjustment would make material stock negative.");
      await connection.query("UPDATE materials SET quantity = ? WHERE id = ?", [next, id]);
      await connection.query(
        `INSERT INTO material_movements (material_id, type, quantity_change, quantity_after, unit_cost, reason, note, created_by)
         VALUES (?, 'adjustment', ?, ?, ?, ?, ?, ?)`,
        [id, delta, next, material.unit_cost, reason, note, adminId || null]
      );
      return this.get(id, connection);
    });
  }

  static async movements(id) {
    const [[material]] = await pool.query("SELECT id FROM materials WHERE id = ?", [id]);
    if (!material) throw httpError("Material not found.", 404);
    const [rows] = await pool.query(
      `SELECT mm.id, mm.type, mm.quantity_change, mm.quantity_after, mm.unit_cost, mm.reason, mm.note, mm.created_at,
              CONCAT_WS(' ', u.first_name, u.last_name) AS admin_name
       FROM material_movements mm LEFT JOIN users u ON u.id = mm.created_by
       WHERE mm.material_id = ? ORDER BY mm.id DESC LIMIT 100`, [id]
    );
    return rows.map((row) => ({ ...row, quantity_change: Number(row.quantity_change), quantity_after: Number(row.quantity_after), unit_cost: Number(row.unit_cost) }));
  }

  static async get(id, connection = pool) {
    const [[row]] = await connection.query("SELECT * FROM materials WHERE id = ?", [id]);
    if (!row) throw httpError("Material not found.", 404);
    return { ...row, quantity: Number(row.quantity), low_stock_threshold: Number(row.low_stock_threshold), unit_cost: Number(row.unit_cost), stock_value: Number((Number(row.quantity) * Number(row.unit_cost)).toFixed(2)) };
  }
}
