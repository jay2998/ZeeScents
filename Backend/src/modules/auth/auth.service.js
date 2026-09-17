import pool from "../../config/db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { config } from "../../config/env.js";
import { sendPasswordResetEmail } from "../../utils/email.js";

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

  // ─── Forgot password ───────────────────────────────────────────────────────
  // Always resolves without revealing whether the email exists, to avoid
  // leaking which addresses have accounts.
  static async requestPasswordReset(email) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      const error = new Error("A valid email address is required");
      error.status = 400;
      throw error;
    }

    const [users] = await pool.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (users.length > 0) {
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await pool.query(
        "INSERT INTO password_resets (email, token, expires_at) VALUES (?, ?, ?)",
        [normalizedEmail, token, expiresAt]
      );

      const resetUrl = `${config.appUrl}/reset-password?token=${token}`;
      await sendPasswordResetEmail(normalizedEmail, resetUrl);
    }

    return { message: "If an account exists for that email, a reset link has been sent." };
  }

  static async resetPassword(token, newPassword) {
    if (!token || !newPassword || newPassword.length < 8) {
      const error = new Error("A valid token and a password of at least 8 characters are required");
      error.status = 400;
      throw error;
    }

    const [resets] = await pool.query(
      "SELECT * FROM password_resets WHERE token = ? AND expires_at > NOW() ORDER BY id DESC LIMIT 1",
      [token]
    );
    if (resets.length === 0) {
      const error = new Error("This reset link is invalid or has expired");
      error.status = 400;
      throw error;
    }

    const reset = resets[0];
    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password_hash = ? WHERE email = ?", [hash, reset.email]);

    // Invalidate every outstanding reset token for this email, not just the
    // one used, so an older leaked link can't still be redeemed afterwards.
    await pool.query("DELETE FROM password_resets WHERE email = ?", [reset.email]);

    return { message: "Password has been reset. You can now log in." };
  }
}