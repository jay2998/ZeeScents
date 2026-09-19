import apiClient from "./apiClient";

// idempotencyKey: one per checkout attempt, reused on retries, so the same
// order can never be placed twice (see backend OrderService.checkout).
export const checkoutRequest = async (checkoutData, { idempotencyKey } = {}) => {
  const response = await apiClient.post("/orders/checkout", checkoutData, {
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
  });
  return response.data;
};

export const fetchOrdersRequest = async () => {
  const response = await apiClient.get("/orders");
  return response.data;
};

export const getPaymentAccountsRequest = async () => {
  const response = await apiClient.get("/payments/accounts");
  return response.data.data;
};

export const submitPaymentProofRequest = async (orderId, { paymentToken, transactionId, receipt }) => {
  const payload = new FormData();
  payload.append("payment_token", paymentToken);
  payload.append("transaction_id", transactionId);
  if (receipt) payload.append("receipt", receipt);
  const response = await apiClient.post(`/payments/${orderId}/submit-proof`, payload);
  return response.data.data;
};
