import { sendError } from "../utils/response.js";

export const errorHandler = (err, req, res, next) => {
  console.error("Error:", err);

  // Handle specific database errors (like duplicates)
  if (err.code === "ER_DUP_ENTRY") {
    return sendError(res, "A record with that information already exists.", 400);
  }

  // Handle JWT errors
  if (err.name === "JsonWebTokenError") {
    return sendError(res, "Invalid token.", 401);
  }

  if (err.name === "TokenExpiredError") {
    return sendError(res, "Token expired.", 401);
  }

  // Default error
  const statusCode = err.status || 500;
  const message = err.message || "Internal Server Error";
  
  return sendError(res, message, statusCode);
};

// Also catch 404s
export const notFoundHandler = (req, res, next) => {
  return sendError(res, "API route not found", 404);
};
