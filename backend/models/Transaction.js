import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    planTier: {
      type: String,
      enum: ["basic", "premium"],
      required: true,
    },
    paymentType: {
      type: String,
      enum: ["one_time", "subscription"],
      default: "one_time",
    },
    gateway: {
      type: String,
      enum: ["razorpay", "cashfree"],
      default: "razorpay",
      index: true,
    },
    gatewayOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    gatewayPaymentId: {
      type: String,
      sparse: true,
      unique: true,
      index: true,
    },
    gatewaySignature: {
      type: String,
      default: "",
    },
    amountINR: {
      type: Number,
      required: true,
      min: 1,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 100,
    },
    currency: {
      type: String,
      default: "INR",
    },
    status: {
      type: String,
      enum: ["created", "paid", "failed", "refunded"],
      default: "created",
      index: true,
    },
    paymentMethod: {
      type: String,
      default: "",
    },
    verifiedBy: {
      type: String,
      enum: ["", "checkout", "webhook", "both"],
      default: "",
    },
    webhookEvents: {
      type: [String],
      default: [],
    },
    failureReason: {
      type: String,
      default: "",
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Transaction", transactionSchema);
