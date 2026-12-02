import SiteSettings from "../../models/SiteSettings.js";
import Transaction from "../../models/Transaction.js";
import User from "../../models/User.js";
import { PaymentGatewayError } from "./PaymentGateway.js";
import { RazorpayGateway } from "./RazorpayGateway.js";

const gateways = {
  razorpay: new RazorpayGateway(),
  // Future gateways (e.g. cashfree: new CashfreeGateway()) can be registered here
};

const TIER_RANK = { free: 0, basic: 1, premium: 2 };

export function getPaymentGateway(name = process.env.PAYMENT_GATEWAY || "razorpay") {
  const key = (name || "razorpay").toLowerCase().trim();
  const gateway = gateways[key];
  if (!gateway) {
    throw new PaymentGatewayError(`Unsupported payment gateway: ${key}`, 400, "UNSUPPORTED_GATEWAY");
  }
  return gateway;
}

export async function getConfiguredPlans() {
  let settings = await SiteSettings.findOne({ key: "main" });
  if (!settings) {
    settings = await SiteSettings.create({ key: "main" });
  }

  const basicPrice = Number(settings.basicPriceINR) > 0 ? Number(settings.basicPriceINR) : 149;
  const premiumPrice = Number(settings.premiumPriceINR) > 0 ? Number(settings.premiumPriceINR) : 349;

  return {
    currency: "INR",
    paymentType: "one_time",
    plans: {
      free: {
        tier: "free",
        name: "Free",
        priceINR: 0,
        amountPaise: 0,
      },
      basic: {
        tier: "basic",
        name: "Basic",
        priceINR: basicPrice,
        amountPaise: Math.round(basicPrice * 100),
      },
      premium: {
        tier: "premium",
        name: "Premium",
        priceINR: premiumPrice,
        amountPaise: Math.round(premiumPrice * 100),
      },
    },
  };
}

/**
 * Atomically marks a transaction as paid (if not already paid) and unlocks the user's tier.
 */
async function fulfillTransaction({
  transactionId,
  paymentId,
  signature = "",
  paymentMethod = "",
  source = "checkout",
  webhookEventType = "",
}) {
  const existing = await Transaction.findById(transactionId);
  if (!existing) {
    throw new PaymentGatewayError("Transaction record not found.", 404, "TRANSACTION_NOT_FOUND");
  }

  // Prevent reusing the same gatewayPaymentId on another order
  if (paymentId) {
    const duplicatePayment = await Transaction.findOne({
      gatewayPaymentId: paymentId,
      _id: { $ne: existing._id },
    });
    if (duplicatePayment) {
      throw new PaymentGatewayError(
        "This payment ID has already been processed for another order.",
        409,
        "DUPLICATE_PAYMENT_ID"
      );
    }
  }

  // Idempotent path: already paid
  if (existing.status === "paid") {
    const updates = {};
    if (source === "webhook" && existing.verifiedBy === "checkout") {
      updates.verifiedBy = "both";
    } else if (source === "checkout" && existing.verifiedBy === "webhook") {
      updates.verifiedBy = "both";
    }
    if (paymentMethod && !existing.paymentMethod) {
      updates.paymentMethod = paymentMethod;
    }
    if (webhookEventType && !existing.webhookEvents.includes(webhookEventType)) {
      updates.$addToSet = { webhookEvents: webhookEventType };
    }

    if (Object.keys(updates).length > 0) {
      const { $addToSet, ...setFields } = updates;
      const updateQuery = {};
      if (Object.keys(setFields).length > 0) updateQuery.$set = setFields;
      if ($addToSet) updateQuery.$addToSet = $addToSet;
      await Transaction.findByIdAndUpdate(existing._id, updateQuery);
    }

    const user = await User.findById(existing.user);
    return { transaction: existing, user, alreadyProcessed: true };
  }

  // Atomic transition from non-paid -> paid to prevent race conditions
  const updateFields = {
    status: "paid",
    gatewayPaymentId: paymentId,
    paidAt: new Date(),
    verifiedBy: source,
  };
  if (signature) updateFields.gatewaySignature = signature;
  if (paymentMethod) updateFields.paymentMethod = paymentMethod;

  const updateOps = { $set: updateFields };
  if (webhookEventType) {
    updateOps.$addToSet = { webhookEvents: webhookEventType };
  }

  const updatedTx = await Transaction.findOneAndUpdate(
    { _id: existing._id, status: { $ne: "paid" } },
    updateOps,
    { new: true }
  );

  // If another concurrent request just transitioned it to paid, return cleanly
  if (!updatedTx) {
    const latestTx = await Transaction.findById(existing._id);
    const user = await User.findById(existing.user);
    return { transaction: latestTx, user, alreadyProcessed: true };
  }

  // Unlock user's tier (only upgrade or keep equal/higher tier; never downgrade)
  const user = await User.findById(updatedTx.user);
  if (user) {
    const currentRank = TIER_RANK[user.tier || "free"] ?? 0;
    const targetRank = TIER_RANK[updatedTx.planTier] ?? 0;
    if (targetRank > currentRank) {
      user.tier = updatedTx.planTier;
    }
    // One-time payment grants permanent access (null expiry); extensible for subscriptions later
    if (updatedTx.paymentType === "one_time") {
      user.tierExpiresAt = null;
    }
    await user.save();
  }

  return { transaction: updatedTx, user, alreadyProcessed: false };
}

export async function createPlanOrder({ user, planTier, paymentType = "one_time", gatewayName }) {
  const normalizedTier = (planTier || "").toLowerCase().trim();
  if (!["basic", "premium"].includes(normalizedTier)) {
    throw new PaymentGatewayError("Invalid plan selected. Choose basic or premium.", 400, "INVALID_PLAN");
  }

  // Prevent paying for a tier the user already owns (or lower)
  const currentRank = TIER_RANK[user.tier || "free"] ?? 0;
  const targetRank = TIER_RANK[normalizedTier] ?? 0;
  if (user.role !== "admin" && currentRank >= targetRank && !user.tierExpiresAt) {
    throw new PaymentGatewayError(
      `You already have ${user.tier === "premium" ? "Premium" : "Basic"} access.`,
      400,
      "ALREADY_SUBSCRIBED"
    );
  }

  const { plans, currency } = await getConfiguredPlans();
  const selectedPlan = plans[normalizedTier];
  if (!selectedPlan || selectedPlan.amountPaise < 100) {
    throw new PaymentGatewayError("Configured plan price is invalid.", 400, "INVALID_PRICE");
  }

  const gateway = getPaymentGateway(gatewayName);
  const receipt = `gc_${normalizedTier}_${user._id.toString().slice(-6)}_${Date.now().toString().slice(-8)}`;

  const gatewayOrder = await gateway.createOrder({
    amountPaise: selectedPlan.amountPaise,
    currency,
    receipt,
    notes: {
      userId: user._id.toString(),
      planTier: normalizedTier,
      paymentType,
      brand: "GotoCodes",
    },
  });

  const transaction = await Transaction.create({
    user: user._id,
    planTier: normalizedTier,
    paymentType,
    gateway: gateway.name,
    gatewayOrderId: gatewayOrder.orderId,
    amountINR: selectedPlan.priceINR,
    amountPaise: selectedPlan.amountPaise,
    currency,
    status: "created",
    metadata: { receipt },
  });

  return {
    gateway: gateway.name,
    keyId: gateway.getPublicKey(),
    orderId: gatewayOrder.orderId,
    amountPaise: gatewayOrder.amountPaise,
    amountINR: selectedPlan.priceINR,
    currency,
    planTier: normalizedTier,
    planName: selectedPlan.name,
    transactionId: transaction._id,
  };
}

export async function verifyCheckoutPayment({
  user,
  orderId,
  paymentId,
  signature,
  gatewayName,
}) {
  if (!orderId || !paymentId || !signature) {
    throw new PaymentGatewayError("Missing payment verification parameters.", 400, "MISSING_PARAMS");
  }

  const transaction = await Transaction.findOne({ gatewayOrderId: orderId });
  if (!transaction) {
    throw new PaymentGatewayError("Order not found.", 404, "ORDER_NOT_FOUND");
  }

  // Ensure the authenticated user owns this order
  if (transaction.user.toString() !== user._id.toString()) {
    throw new PaymentGatewayError("Unauthorized payment verification attempt.", 403, "FORBIDDEN_ORDER");
  }

  const gateway = getPaymentGateway(gatewayName || transaction.gateway);
  const isValid = gateway.verifyPaymentSignature({ orderId, paymentId, signature });
  if (!isValid) {
    await Transaction.findByIdAndUpdate(transaction._id, {
      $set: { failureReason: "Invalid payment signature" },
    });
    throw new PaymentGatewayError("Payment signature verification failed.", 400, "INVALID_SIGNATURE");
  }

  // Fetch authoritative payment details from Razorpay API when available
  let paymentMethod = "";
  try {
    const details = await gateway.fetchPaymentDetails(paymentId);
    if (details.orderId && details.orderId !== orderId) {
      throw new PaymentGatewayError("Payment does not match order.", 400, "ORDER_MISMATCH");
    }
    if (details.amountPaise && Number(details.amountPaise) !== Number(transaction.amountPaise)) {
      throw new PaymentGatewayError("Payment amount mismatch.", 400, "AMOUNT_MISMATCH");
    }
    if (details.status === "failed") {
      throw new PaymentGatewayError("Payment failed at gateway.", 400, "PAYMENT_FAILED");
    }
    paymentMethod = details.method || "";
  } catch (err) {
    if (err instanceof PaymentGatewayError) throw err;
    // If gateway fetch transiently fails after valid HMAC signature, proceed with verified signature
  }

  return fulfillTransaction({
    transactionId: transaction._id,
    paymentId,
    signature,
    paymentMethod,
    source: "checkout",
  });
}

export async function processWebhookEvent({ rawBody, signature, eventIdHeader, gatewayName = "razorpay" }) {
  const gateway = getPaymentGateway(gatewayName);
  const isSignatureValid = gateway.verifyWebhookSignature(rawBody, signature);
  if (!isSignatureValid) {
    throw new PaymentGatewayError("Invalid webhook signature.", 400, "INVALID_WEBHOOK_SIGNATURE");
  }

  const event = gateway.parseWebhookEvent(rawBody);
  const eventMarker = eventIdHeader ? `${event.eventType}:${eventIdHeader}` : event.eventType;

  if (!event.orderId) {
    return { handled: false, reason: "No order_id in webhook payload", eventType: event.eventType };
  }

  const transaction = await Transaction.findOne({ gatewayOrderId: event.orderId });
  if (!transaction) {
    return { handled: false, reason: "Order not found in database", eventType: event.eventType };
  }

  // Idempotency: if this exact webhook delivery ID was already processed, acknowledge cleanly
  if (eventIdHeader && transaction.webhookEvents.includes(eventMarker)) {
    return { handled: true, duplicate: true, eventType: event.eventType };
  }

  if (event.eventType === "payment.captured" || event.eventType === "order.paid") {
    // Verify amount and currency match what we created on the server
    if (
      event.amountPaise &&
      Number(event.amountPaise) !== Number(transaction.amountPaise)
    ) {
      await Transaction.findByIdAndUpdate(transaction._id, {
        $set: { failureReason: `Webhook amount mismatch: ${event.amountPaise} vs ${transaction.amountPaise}` },
        $addToSet: { webhookEvents: eventMarker },
      });
      throw new PaymentGatewayError("Webhook amount mismatch.", 400, "WEBHOOK_AMOUNT_MISMATCH");
    }

    const result = await fulfillTransaction({
      transactionId: transaction._id,
      paymentId: event.paymentId,
      paymentMethod: event.method,
      source: "webhook",
      webhookEventType: eventMarker,
    });

    return {
      handled: true,
      alreadyProcessed: result.alreadyProcessed,
      eventType: event.eventType,
      transactionId: transaction._id,
    };
  }

  if (event.eventType === "payment.failed") {
    if (transaction.status !== "paid") {
      await Transaction.findByIdAndUpdate(transaction._id, {
        $set: {
          status: "failed",
          gatewayPaymentId: event.paymentId || transaction.gatewayPaymentId,
          paymentMethod: event.method || transaction.paymentMethod,
          failureReason: event.failureReason || "Payment failed",
        },
        $addToSet: { webhookEvents: eventMarker },
      });
    }
    return { handled: true, eventType: event.eventType, transactionId: transaction._id };
  }

  // Record other events for auditability without failing webhook delivery
  await Transaction.findByIdAndUpdate(transaction._id, {
    $addToSet: { webhookEvents: eventMarker },
  });
  return { handled: false, eventType: event.eventType };
}
