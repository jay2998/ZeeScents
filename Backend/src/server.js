import app from "./app.js";
import { config } from "./config/env.js";
import pool from "./database/connection.js";
import { verifyEmailConfiguration } from "./utils/email.js";
import { ReturnsService } from "./modules/returns/returns.service.js";
import { OrderService } from "./modules/orders/order.service.js";

async function startServer() {
  const server = app.listen(config.port, "0.0.0.0", () => {
    console.log(`Server running on port ${config.port}`);
  });
  // Node aborts a request after 5 minutes by default — too short for an
  // admin uploading a 100MB+ product video on a slow connection.
  server.requestTimeout = 20 * 60 * 1000;

  // Verify SMTP connectivity and login at startup (non-blocking). Logs
  // success or failure so outbound mail issues are visible in the logs.
  verifyEmailConfiguration()
    .then(() => console.log("[smtp] SMTP connection and login verified."))
    .catch((error) => console.error("[smtp] SMTP verification failed:", error));

  // Start serving health/chat requests even if MySQL credentials need repair.
  // The health endpoint reports the database state separately.
  pool.query("SELECT 1")
    .then(() => console.log("Database connected successfully."))
    .catch((err) => console.error("[database] connection unavailable:", err.code || err.message));

  // Return reminders and expiry.
  const housekeeping = () => ReturnsService.runHousekeeping().catch((e) => console.error("[returns] housekeeping failed:", e.message));
  setTimeout(housekeeping, 30 * 1000);
  setInterval(housekeeping, 60 * 60 * 1000).unref();

  // Unpaid online orders give their reserved stock back after the hold time.
  const releaseUnpaid = () => OrderService.autoCancelUnpaid().catch((e) => console.error("[orders] auto-cancel failed:", e.message));
  setTimeout(releaseUnpaid, 45 * 1000);
  setInterval(releaseUnpaid, 5 * 60 * 1000).unref();
}

startServer();
