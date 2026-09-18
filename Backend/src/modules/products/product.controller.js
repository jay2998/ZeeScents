import { ProductService } from "./product.service.js";
import { sendSuccess, sendCreated } from "../../utils/response.js";

// Builds the final ordered image-url list (cover first, max 5) from the
// multipart contract: `images` files (new uploads, in gallery order) plus
// `image_slots` — a JSON array with one entry per final image, each either
// the string "new" (consume the next uploaded file) or an existing image's
// URL to keep as-is. Falls back to the old single-image contract
// (req.files[0] / body.image_url) when the client doesn't send
// image_slots, so any older caller still works.
function resolveImageUrls(req) {
  const files = req.files || [];

  if (!req.body.image_slots) {
    const single = files[0] ? `/uploads/${files[0].filename}` : req.body.image_url;
    return single ? [single] : [];
  }

  let slots;
  try {
    slots = JSON.parse(req.body.image_slots);
  } catch {
    const error = new Error("Invalid image_slots payload");
    error.status = 400;
    throw error;
  }
  if (!Array.isArray(slots) || slots.length === 0 || slots.length > 5) {
    const error = new Error("A product needs between 1 and 5 images");
    error.status = 400;
    throw error;
  }

  let fileIndex = 0;
  return slots.map((slot) => {
    if (slot === "new") {
      const file = files[fileIndex++];
      if (!file) {
        const error = new Error("Missing uploaded file for an image slot");
        error.status = 400;
        throw error;
      }
      return `/uploads/${file.filename}`;
    }
    return slot; // existing URL, kept as-is
  });
}

export class ProductController {
  static async getPublicProducts(req, res, next) {
    try {
      const { products, pagination } = await ProductService.getPublicProducts(req.query);
      return sendSuccess(res, products, null, 200, pagination);
    } catch (error) {
      next(error);
    }
  }

  static async getAllAdminProducts(req, res, next) {
    try {
      const products = await ProductService.getAllAdminProducts();
      return sendSuccess(res, products);
    } catch (error) {
      next(error);
    }
  }

  static async getProductBySlug(req, res, next) {
    try {
      const product = await ProductService.getProductBySlug(req.params.slug);
      return sendSuccess(res, product);
    } catch (error) {
      next(error);
    }
  }

  static async create(req, res, next) {
    try {
      const imageUrls = resolveImageUrls(req);
      const productData = { ...req.body, imageUrls };
      const product = await ProductService.createProduct(productData);
      return sendCreated(res, product);
    } catch (error) {
      next(error);
    }
  }

  static async update(req, res, next) {
    try {
      const imageUrls = resolveImageUrls(req);
      const productData = { ...req.body, imageUrls };
      const product = await ProductService.updateProduct(req.params.id, productData);
      return sendSuccess(res, product);
    } catch (error) {
      next(error);
    }
  }

  static async delete(req, res, next) {
    try {
      await ProductService.deleteProduct(req.params.id);
      return sendSuccess(res, null, "Product deleted successfully");
    } catch (error) {
      next(error);
    }
  }
}