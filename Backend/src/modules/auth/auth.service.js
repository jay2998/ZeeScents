import pool from "../../config/db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../../config/env.js";

export class AuthService {
  static async signup({ email, password, first_name, last_name }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedFirstName = String(first_name || "").trim();
    const normalizedLastName = String(last_name || "").trim();

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail) || !password || !normalizedFirstName || !normalizedLastName) {
      const error = new Error("Email, password, first name, and last name are required");
      error.status = 400;
      throw error;
    }

    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (existing.length > 0) {
      const error = new Error("Email already exists");
      error.status = 400;
      throw error;
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      "INSERT INTO users (email, password_hash, first_name, last_name) VALUES (?, ?, ?, ?)",
      [normalizedEmail, hash, normalizedFirstName, normalizedLastName]
    );

    const token = jwt.sign({ id: result.insertId, role: "customer" }, config.jwtSecret, { expiresIn: "7d" });

    return {
      token,
      user: {
        id: result.insertId,
        email: normalizedEmail,
        first_name: normalizedFirstName,
        last_name: normalizedLastName,
        role: "customer",
      }
    };
  }

  static async login({ email, password }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!normalizedEmail || !password) {
      const error = new Error("Email and password are required");
      error.status = 400;
      throw error;
    }

    const [users] = await pool.query("SELECT * FROM users WHERE email = ?", [normalizedEmail]);
    if (users.length === 0) {
      const error = new Error("Invalid credentials");
      error.status = 401;
      throw error;
    }

    const user = users[0];
    if (user.status !== "active") {
      const error = new Error("This account is disabled");
      error.status = 403;
      throw error;
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      const error = new Error("Invalid credentials");
      error.status = 401;
      throw error;
    }

    const token = jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: "7d" });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
      }
    };
  }

  static async getCurrentUser(userId) {
    const [users] = await pool.query(
      "SELECT id, email, first_name, last_name, role FROM users WHERE id = ?",
      [userId]
    );

    if (users.length === 0) {
      const error = new Error("User not found");
      error.status = 404;
      throw error;
    }

    return users[0];
  }
}
