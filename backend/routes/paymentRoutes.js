import express from "express";
import { protect } from "../middleware/auth.js";
import Transaction from "../models/Transaction.js";
import { PaymentGatewayError } from "../services/payments/PaymentGateway.js";
import {
  createPlanOrder,
  getConfiguredPlans,
  processWebhookEvent,
  verifyCheckoutPayment,
} from "../services/payments/paymentService.js";

const router = express.Router();

// @route GET /api/payments/plans
// Public endpoint returning configurable plan prices from SiteSettings
router.get("/plans", async (_req, res) => {
  try {
    const planConfig = await getConfiguredPlans();
    res.json(planConfig);
  } catch (err) {
    res.status(500).json({ message: "Failed to load pricing plans." });
  }
});

// @route POST /api/payments/create-order
// Authenticated: creates server-side Razorpay order using authoritative DB price
router.post("/create-order", protect, async (req, res) => {
  try {
    const { planTier, paymentType = "one_time", gateway } = req.body;
    const orderData = await createPlanOrder({
      user: req.user,
      planTier,
      paymentType,
      gatewayName: gateway,
    });

    res.status(201).json({
      ...orderData,
      prefill: {
        name: req.user.name,
        email: req.user.email,
      },
    });
  } catch (err) {
    if (err instanceof PaymentGatewayError) {
      return res.status(err.statusCode).json({ message: err.message, code: err.code });
    }
    res.status(500).json({ message: "Could not initialize payment order.", error: err.message });
  }
});

// @route POST /api/payments/verify
// Authenticated: verifies Razorpay signature & unlocks user's tier
router.post("/verify", protect, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      gateway,
    } = req.body;

    const result = await verifyCheckoutPayment({
      user: req.user,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
      gatewayName: gateway,
    });

    res.json({
      verified: true,
      alreadyProcessed: result.alreadyProcessed,
      user: result.user?.toSafeObject ? result.user.toSafeObject() : result.user,
      transaction: {
        id: result.transaction._id,
        planTier: result.transaction.planTier,
        amountINR: result.transaction.amountINR,
        status: result.transaction.status,
        paymentMethod: result.transaction.paymentMethod,
        paidAt: result.transaction.paidAt,
      },
    });
  } catch (err) {
    if (err instanceof PaymentGatewayError) {
      return res.status(err.statusCode).json({ message: err.message, code: err.code });
    }
    res.status(500).json({ message: "Payment verification failed.", error: err.message });
  }
});

// @route GET /api/payments/my-transactions
// Authenticated: returns current user's transaction history
router.get("/my-transactions", protect, async (req, res) => {
  try {
    const transactions = await Transaction.find({ user: req.user._id })
      .select("-gatewaySignature -webhookEvents")
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: "Could not fetch transactions." });
  }
});

/**
 * Webhook handler — MUST be mounted with express.raw({ type: "application/json" })
 * before express.json() so HMAC signature verification uses the exact raw body.
 */
export async function razorpayWebhookHandler(req, res) {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];
    const result = await processWebhookEvent({
      rawBody: req.body,
      signature: typeof signature === "string" ? signature : "",
      eventIdHeader: typeof eventId === "string" ? eventId : "",
      gatewayName: "razorpay",
    });

    res.status(200).json({ received: true, ...result });
  } catch (err) {
    if (err instanceof PaymentGatewayError) {
      return res.status(err.statusCode).json({ message: err.message, code: err.code });
    }
    res.status(500).json({ message: "Webhook processing failed." });
  }
}

export default router;
