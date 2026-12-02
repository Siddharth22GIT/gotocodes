export class PaymentGatewayError extends Error {
  constructor(message, statusCode = 500, code = "PAYMENT_GATEWAY_ERROR") {
    super(message);
    this.name = "PaymentGatewayError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Base contract for modular payment gateways (Razorpay, Cashfree, etc.).
 * Any new gateway provider should implement these methods.
 */
export class PaymentGateway {
  constructor(name) {
    this.name = name;
  }

  getPublicKey() {
    throw new Error(`${this.name}: getPublicKey() not implemented`);
  }

  async createOrder(_params) {
    throw new Error(`${this.name}: createOrder() not implemented`);
  }

  verifyPaymentSignature(_params) {
    throw new Error(`${this.name}: verifyPaymentSignature() not implemented`);
  }

  verifyWebhookSignature(_rawBody, _signature) {
    throw new Error(`${this.name}: verifyWebhookSignature() not implemented`);
  }

  parseWebhookEvent(_rawBody) {
    throw new Error(`${this.name}: parseWebhookEvent() not implemented`);
  }

  async fetchPaymentDetails(_paymentId) {
    throw new Error(`${this.name}: fetchPaymentDetails() not implemented`);
  }
}
