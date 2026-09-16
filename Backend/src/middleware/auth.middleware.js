import jwt from "jsonwebtoken";
import { config } from "../config/env.js";

export const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
};

// Guest checkout remains available, while authenticated customers can have
// their orders linked to their account for dashboard order history.
export const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return next();
  try {
    req.user = jwt.verify(authHeader.split(" ")[1], config.jwtSecret);
  } catch {
    // A stale guest token must not prevent checkout; protected routes still
    // use requireAuth and reject it.
  }
  next();
};

export const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    return res.status(403).json({ success: false, message: "Forbidden" });
  }
};
