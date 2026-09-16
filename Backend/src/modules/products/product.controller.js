import { ProductService } from "./product.service.js";
import { sendSuccess, sendCreated } from "../../utils/response.js";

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
      const image_url = req.file ? `/uploads/${req.file.filename}` : req.body.image_url;
      const productData = { ...req.body, image_url };
      
      const product = await ProductService.createProduct(productData);
      return sendCreated(res, product);
    } catch (error) {
      next(error);
    }
  }

  static async update(req, res, next) {
    try {
      let image_url = req.body.image_url;
      if (req.file) image_url = `/uploads/${req.file.filename}`;
      
      const productData = { ...req.body, image_url };
      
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
