import apiClient from "./apiClient";

export const fetchProductsRequest = async () => {
  const response = await apiClient.get("/products");
  return response.data;
};

export const fetchProductBySlugRequest = async (slug) => {
  const response = await apiClient.get(`/products/${slug}`);
  return response.data;
};
