import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../database/connection.js";
import { config } from "../config/env.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

// =========================
// SIGN UP
// =========================
router.post("/signup", async (req, res, next) => {
  try {
    const {
      email,
      password,
      first_name,
      last_name,
      firstName,
      lastName,
    } = req.body;

    const fName = first_name || firstName;
    const lName = last_name || lastName;

    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedFirstName = String(fName || "").trim();
    const normalizedLastName = String(lName || "").trim();

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail) || !password || !normalizedFirstName || !normalizedLastName) {
      return res.status(400).json({
        success: false,
        message: "Email, password, first name, and last name are required",
      });
    }

    const [existing] = await pool.query(
      "SELECT id FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Email already exists",
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      `INSERT INTO users
       (email, password_hash, first_name, last_name)
       VALUES (?, ?, ?, ?)`,
      [normalizedEmail, hash, normalizedFirstName, normalizedLastName]
    );

    const token = jwt.sign(
      {
        id: result.insertId,
        role: "customer",
      },
      config.jwtSecret,
      {
        expiresIn: "7d",
      }
    );

    return res.status(201).json({
      success: true,
      token,
      user: {
        id: result.insertId,
        email: normalizedEmail,
        first_name: normalizedFirstName,
        last_name: normalizedLastName,
        role: "customer",
      },
    });
  } catch (error) {
    next(error);
  }
});

// =========================
// LOGIN
// =========================
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const [users] = await pool.query(
      "SELECT * FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const user = users[0];

    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "This account is disabled",
      });
    }

    const valid = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
      },
      config.jwtSecret,
      {
        expiresIn: "7d",
      }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

// =========================
// CURRENT USER
// =========================
router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const [users] = await pool.query(
      `SELECT
        id,
        email,
        first_name,
        last_name,
        role
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.json({
      success: true,
      user: users[0],
    });
  } catch (error) {
    next(error);
  }
});

export default router;
