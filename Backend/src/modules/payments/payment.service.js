import pool from "../../config/db.js";
import crypto from "crypto";
import { config } from "../../config/env.js";

const gatewayDate = (date) => date.toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
const sortedValues = (fields) =>
  Object.keys(fields)
    .sort()
    .map((key) => fields[key])
    .filter(Boolean)
    .join("&");

function buildJazzCash(order, payment) {
  const { endpoint, merchantId, password, integritySalt } = config.jazzCash;
  if (!endpoint || !merchantId || !password || !integritySalt)
    throw new Error("JazzCash is not configured on the server");

  const now = new Date();
  const reference = `T${order.id}${Date.now()}`.slice(0, 30);
  const fields = {
    pp_Version: "1.1", pp_TxnType: "MWALLET", pp_Language: "EN",
    pp_MerchantID: merchantId, pp_Password: password, pp_BankID: "TBANK",
    pp_ProductID: "RETL", pp_TxnRefNo: reference,
    pp_Amount: String(Math.round(Number(payment.amount) * 100)),
    pp_TxnCurrency: "PKR", pp_TxnDateTime: gatewayDate(now),
    pp_BillReference: `order-${order.id}`,
    pp_Description: `ZeeScents order #${order.id}`,
    pp_TxnExpiryDateTime: gatewayDate(new Date(now.getTime() + 60 * 60 * 1000)),
    pp_ReturnURL: `${config.appUrl}/payment-return?order=${order.id}`,
    ppmpf_1: String(order.id), ppmpf_2: payment.payment_token,
  };
  fields.pp_SecureHash = crypto
    .createHmac("sha256", integritySalt)
    .update(`${integritySalt}&${sortedValues(fields)}`)
    .digest("hex")
    .toUpperCase();
  return { endpoint, fields, reference };
}

function buildEasyPaisa(order, payment) {
  const { endpoint, storeId, hashKey } = config.easyPaisa;
  if (!endpoint || !storeId || !hashKey) throw new Error("Easypaisa is not configured on the server");
  const expiryDate = new Date(Date.now() + 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace(/[T:-]/g, "");
  const fields = {
    storeId,
    amount: Number(payment.amount).toFixed(2),
    postBackURL: `${config.appUrl}/payment-return?order=${order.id}`,
    orderRefNum: `ZS-${order.id}-${Date.now()}`,
    expiryDate,
    autoRedirect: "1",
    paymentMethod: "MA",
    merchantHashedReq: "",
    customData1: String(order.id),
    customData2: payment.payment_token,
  };
  fields.merchantHashedReq = crypto
    .createHash("md5")
    .update(
      `${fields.storeId}${fields.amount}${fields.postBackURL}${fields.orderRefNum}${fields.expiryDate}${fields.autoRedirect}${fields.paymentMethod}${hashKey}`
    )
    .digest("hex");
  return { endpoint, fields, reference: fields.orderRefNum };
}

export class PaymentService {
  static async initiate(orderId, paymentToken) {
    const [rows] = await pool.query(
      `SELECT o.id, p.id AS payment_id, p.amount, p.method, p.payment_token, p.status
       FROM orders o JOIN payments p ON p.order_id = o.id
       WHERE o.id = ? AND p.payment_token = ?`,
      [orderId, paymentToken]
    );
    const payment = rows[0];
    if (!payment || payment.status !== "pending")
      throw Object.assign(new Error("Payment session not found"), { status: 404 });

    const hosted =
      payment.method === "jazzcash" ? buildJazzCash(payment, payment) :
      payment.method === "easypaisa" ? buildEasyPaisa(payment, payment) : null;

    if (!hosted) throw Object.assign(new Error("Cash on delivery does not require online payment"), { status: 400 });

    await pool.query("UPDATE payments SET gateway_reference = ? WHERE id = ?", [hosted.reference, payment.payment_id]);
    return { gateway: payment.method, endpoint: hosted.endpoint, fields: hosted.fields };
  }

  static async handleCallback(provider, body) {
    const token = provider === "jazzcash" ? body.ppmpf_2 : body.customData2;
    const successful =
      provider === "jazzcash"
        ? body.pp_ResponseCode === "000"
        : String(body.responseCode || "") === "000";

    if (!token || !["jazzcash", "easypaisa"].includes(provider))
      throw Object.assign(new Error("Invalid payment callback"), { status: 400 });

    await pool.query("UPDATE payments SET status = ? WHERE payment_token = ? AND method = ?", [
      successful ? "paid" : "failed",
      token,
      provider,
    ]);
    if (successful) {
      await pool.query(
        "UPDATE orders o JOIN payments p ON p.order_id = o.id SET o.status = 'processing' WHERE p.payment_token = ?",
        [token]
      );
    }
  }

  static async adminList() {
    const [payments] = await pool.query(
      `SELECT p.id, p.order_id, p.amount, p.method, p.status, p.gateway_reference, p.created_at, o.email
       FROM payments p JOIN orders o ON o.id = p.order_id ORDER BY p.created_at DESC`
    );
    return payments;
  }
}
