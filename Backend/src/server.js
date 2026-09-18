import app from "./app.js";
import { config } from "./config/env.js";
import pool from "./database/connection.js";

async function startServer() {
  try {
    await pool.query("SELECT 1");
    console.log("Database connected successfully.");
    
    app.listen(config.port, "0.0.0.0", () => {
      console.log(`Server running on port ${config.port}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

startServer();
