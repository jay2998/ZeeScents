// NOTE: this file already exists in the project (referenced by the original
// AdminDashboard.jsx). Included here only so this delivery runs standalone —
// do NOT overwrite your real implementation with this stub.
export const parsePrice = (value) =>
  typeof value === "number" ? value : parseFloat(String(value || "").replace(/[^0-9.]/g, "")) || 0;

export const formatPrice = (amount) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(amount || 0));
