import dotenv from "dotenv";
dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

if (!process.env.JWT_SECRET) {
  if (isProduction) {
    // Never allow the app to boot in production while signing tokens with a
    // publicly-known default secret — that's an authentication bypass risk.
    throw new Error(
      "JWT_SECRET environment variable is required in production. Set it before starting the server."
    );
  }
  console.warn(
    "[config] JWT_SECRET is not set — using an insecure development-only default. " +
    "Set JWT_SECRET in your .env before deploying."
  );
}

export const config = {
  port: process.env.PORT || 5000,
  db: {
    host: process.env.DB_HOST || "127.0.0.1",
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "zeescents_db",
  },
  jwtSecret: process.env.JWT_SECRET || "dev_only_insecure_secret",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  appUrl: process.env.APP_URL || process.env.FRONTEND_URL || "http://localhost:5173",
};