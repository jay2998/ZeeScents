import apiClient from "./apiClient";

export const checkoutRequest = async (checkoutData) => {
  const response = await apiClient.post("/orders/checkout", checkoutData);
  return response.data;
};

export const fetchOrdersRequest = async () => {
  const response = await apiClient.get("/orders");
  return response.data;
};
