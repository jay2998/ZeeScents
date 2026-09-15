import express from "express";
import cors from "cors";
import { config } from "./config/env.js";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import authRoutes from "./modules/auth.routes.js";
import productRoutes from "./modules/product.routes.js";
import categoryRoutes from "./modules/category.routes.js";
import cartRoutes from "./modules/cart.routes.js";
import orderRoutes from "./modules/order.routes.js";
import paymentRoutes from "./modules/payment.routes.js";
import deliveryRoutes from "./modules/delivery.routes.js";
import customerRoutes from "./modules/customer.routes.js";
import reviewRoutes from "./modules/review.routes.js";
import promoRoutes from "./modules/promo.routes.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(express.json());
app.use("/uploads", express.static("uploads"));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200
});
app.use("/api/", limiter);

// Health check
app.get("/api/health", (req, res) => res.json({ success: true, message: "ZeeScents API is running" }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/delivery", deliveryRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/promotions", promoRoutes);

// Keep API misses consistent with other JSON responses instead of returning
// Express's HTML 404 page.
app.use("/api", (req, res) => {
  res.status(404).json({ success: false, message: "API route not found" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error"
  });
});

export default app;
