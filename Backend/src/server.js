import app from "./app.js";
import { config } from "./config/env.js";
import pool from "./database/connection.js";

async function startServer() {
  try {
    await pool.query("SELECT 1");
    console.log("Database connected successfully.");
    
    const server = app.listen(config.port, "0.0.0.0", () => {
      console.log(`Server running on port ${config.port}`);
    });
    // Node aborts a request after 5 minutes by default — too short for an
    // admin uploading a 100MB+ product video on a slow connection.
    server.requestTimeout = 20 * 60 * 1000;
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

startServer();
