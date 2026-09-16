// Realistic temporary mock data for the ZeeScents admin UI.
// TODO(backend): remove this file once every page consumes live API data via src/admin/api/adminService.js.

export const mockProducts = [
  { id: "p1", name: "Noir de Santal", category_name: "Unisex EDP", price: 12500, stock: 34, status: "active", sku: "ZS-NDS-50" },
  { id: "p2", name: "Velvet Oud", category_name: "For Him", price: 15800, stock: 6, status: "low_stock", sku: "ZS-VO-50" },
  { id: "p3", name: "Bloom Blanc", category_name: "For Her", price: 9800, stock: 0, status: "out_of_stock", sku: "ZS-BB-50" },
  { id: "p4", name: "Amber Rose", category_name: "For Her", price: 11200, stock: 52, status: "active", sku: "ZS-AR-50" },
  { id: "p5", name: "Cedar & Smoke", category_name: "For Him", price: 13400, stock: 21, status: "active", sku: "ZS-CS-50" },
  { id: "p6", name: "Fig & Neroli", category_name: "Unisex EDP", price: 10600, stock: 0, status: "draft", sku: "ZS-FN-50" },
];

export const mockCategories = [
  { id: "c1", name: "For Her", product_count: 18, description: "Floral, gourmand and oriental compositions." },
  { id: "c2", name: "For Him", product_count: 14, description: "Woody, spicy and leather-forward scents." },
  { id: "c3", name: "Unisex EDP", product_count: 9, description: "Shared, boundary-free fragrances." },
  { id: "c4", name: "Travel Sizes", product_count: 12, description: "20ml and 30ml formats." },
];

export const mockOrders = [
  { id: "1042", email: "amina.raza@example.com", status: "processing", total_amount: 24800, items: 2, payment_method: "jazzcash", placed_at: "2026-09-15T10:20:00Z" },
  { id: "1041", email: "hassan.b@example.com", status: "shipped", total_amount: 12500, items: 1, payment_method: "cod", placed_at: "2026-09-14T16:05:00Z" },
  { id: "1040", email: "guest", status: "pending", total_amount: 21400, items: 2, payment_method: "easypaisa", placed_at: "2026-09-14T09:41:00Z" },
  { id: "1039", email: "sara.k@example.com", status: "delivered", total_amount: 9800, items: 1, payment_method: "cod", placed_at: "2026-09-12T13:15:00Z" },
  { id: "1038", email: "omar.f@example.com", status: "cancelled", total_amount: 15800, items: 1, payment_method: "jazzcash", placed_at: "2026-09-11T11:02:00Z" },
];

export const mockOrderItems = {
  1042: [
    { id: "i1", name: "Noir de Santal", qty: 1, price: 12500 },
    { id: "i2", name: "Amber Rose", qty: 1, price: 11200 },
  ],
};

export const mockCustomers = [
  { id: "u1", first_name: "Amina", last_name: "Raza", email: "amina.raza@example.com", order_count: 6, total_spent: 84200, joined_at: "2025-02-11" },
  { id: "u2", first_name: "Hassan", last_name: "Baig", email: "hassan.b@example.com", order_count: 3, total_spent: 39900, joined_at: "2025-06-02" },
  { id: "u3", first_name: "Sara", last_name: "Khan", email: "sara.k@example.com", order_count: 1, total_spent: 9800, joined_at: "2026-01-19" },
  { id: "u4", first_name: "Omar", last_name: "Farooq", email: "omar.f@example.com", order_count: 8, total_spent: 132400, joined_at: "2024-11-30" },
];

export const mockPromotions = [
  { id: "pr1", code: "GOLD10", type: "percentage", value: 10, status: "active", usage: 128, expires_at: "2026-11-01" },
  { id: "pr2", code: "WELCOME500", type: "fixed", value: 500, status: "active", usage: 402, expires_at: "2026-12-31" },
  { id: "pr3", code: "EID2026", type: "percentage", value: 20, status: "expired", usage: 891, expires_at: "2026-04-10" },
];

export const mockReviews = [
  { id: "r1", product_name: "Noir de Santal", customer_name: "Amina R.", rating: 5, comment: "Long lasting, smells expensive.", status: "approved", created_at: "2026-09-10" },
  { id: "r2", product_name: "Velvet Oud", customer_name: "Hassan B.", rating: 2, comment: "Bottle arrived half empty.", status: "flagged", created_at: "2026-09-12" },
  { id: "r3", product_name: "Bloom Blanc", customer_name: "Sara K.", rating: 4, comment: "Lovely for daywear.", status: "pending", created_at: "2026-09-13" },
];

export const mockPayments = [
  { id: "pay1", order_id: "1042", email: "amina.raza@example.com", method: "jazzcash", amount: 24800, status: "paid" },
  { id: "pay2", order_id: "1041", email: "hassan.b@example.com", method: "cod", amount: 12500, status: "pending" },
  { id: "pay3", order_id: "1040", email: "guest", method: "easypaisa", amount: 21400, status: "paid" },
  { id: "pay4", order_id: "1038", email: "omar.f@example.com", method: "jazzcash", amount: 15800, status: "failed" },
];

export const mockSalesTrend = [4200, 5100, 4800, 6200, 7100, 6800, 8200, 9100, 8700, 9600, 10400, 11200];
