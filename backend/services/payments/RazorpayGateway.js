import crypto from "crypto";
import Razorpay from "razorpay";
import { PaymentGateway, PaymentGatewayError } from "./PaymentGateway.js";

function safeCompareHex(expectedHex, providedHex) {
  if (!expectedHex || !providedHex || typeof providedHex !== "string") return false;
  const a = Buffer.from(expectedHex, "utf8");
  const b = Buffer.from(providedHex.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export class RazorpayGateway extends PaymentGateway {
  constructor() {
    super("razorpay");
    this.client = null;
  }

  _getCredentials() {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
      throw new PaymentGatewayError(
        "Razorpay API credentials are not configured on the server.",
        503,
        "RAZORPAY_NOT_CONFIGURED"
      );
    }
    return { keyId, keySecret };
  }

  _getClient() {
    const { keyId, keySecret } = this._getCredentials();
    if (!this.client) {
      this.client = new Razorpay({ key_id: keyId, key_secret: keySecret });
    }
    return this.client;
  }

  getPublicKey() {
    const { keyId } = this._getCredentials();
    return keyId;
  }

  async createOrder({ amountPaise, currency = "INR", receipt, notes = {} }) {
    const client = this._getClient();
    try {
      const order = await client.orders.create({
        amount: amountPaise,
        currency,
        receipt,
        notes,
      });

      return {
        orderId: order.id,
        amountPaise: order.amount,
        currency: order.currency,
        receipt: order.receipt,
        status: order.status,
      };
    } catch (err) {
      if (err?.statusCode === 401) {
        throw new PaymentGatewayError(
          "Razorpay authentication failed. Check your server API credentials.",
          502,
          "RAZORPAY_AUTH_FAILED"
        );
      }
      throw new PaymentGatewayError(
        err?.error?.description || err?.message || "Failed to create Razorpay order.",
        err?.statusCode || 500,
        "RAZORPAY_ORDER_FAILED"
      );
    }
  }

  verifyPaymentSignature({ orderId, paymentId, signature }) {
    if (!orderId || !paymentId || !signature) return false;
    const { keySecret } = this._getCredentials();
    const expected = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    return safeCompareHex(expected, signature);
  }

  verifyWebhookSignature(rawBody, signature) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      throw new PaymentGatewayError(
        "RAZORPAY_WEBHOOK_SECRET is not configured on the server.",
        503,
        "WEBHOOK_SECRET_MISSING"
      );
    }
    if (!rawBody || !signature) return false;
    const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), "utf8");
    const expected = crypto
      .createHmac("sha256", webhookSecret)
      .update(bodyBuffer)
      .digest("hex");
    return safeCompareHex(expected, signature);
  }

  parseWebhookEvent(rawBody) {
    const text = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody);
    const payload = JSON.parse(text);
    const eventType = payload?.event || "";
    const paymentEntity = payload?.payload?.payment?.entity || {};
    const orderEntity = payload?.payload?.order?.entity || {};

    return {
      eventType,
      orderId: paymentEntity.order_id || orderEntity.id || "",
      paymentId: paymentEntity.id || "",
      status: paymentEntity.status || orderEntity.status || "",
      amountPaise: paymentEntity.amount || orderEntity.amount || 0,
      currency: paymentEntity.currency || orderEntity.currency || "INR",
      method: paymentEntity.method || "",
      failureReason: paymentEntity.error_description || paymentEntity.error_reason || "",
      raw: payload,
    };
  }

  async fetchPaymentDetails(paymentId) {
    const client = this._getClient();
    const payment = await client.payments.fetch(paymentId);
    return {
      paymentId: payment.id,
      orderId: payment.order_id,
      amountPaise: payment.amount,
      currency: payment.currency,
      status: payment.status,
      method: payment.method || "",
      captured: Boolean(payment.captured),
    };
  }
}
