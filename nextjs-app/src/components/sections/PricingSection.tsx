"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Zap, Crown, Star, ShieldCheck, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import Button3D from "@/components/ui/Button3D";
import AuthGateModal from "@/components/ui/AuthGateModal";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

interface Settings {
  basicPriceINR: number;
  premiumPriceINR: number;
}

interface PricingPlan {
  name: string;
  tier: "free" | "basic" | "premium";
  price: number;
  color: string;
  glowColor: string;
  icon: React.ReactNode;
  features: string[];
  isPopular?: boolean;
  cta: string;
}

interface PricingSectionProps {
  settings: Settings | null;
  onPaymentSuccess?: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, callback: (resp: any) => void) => void;
    };
  }
}

const TIER_RANK: Record<string, number> = { free: 0, basic: 1, premium: 2 };

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PricingSection({ settings, onPaymentSuccess }: PricingSectionProps) {
  const { user, refreshUser } = useAuth();
  const [gateOpen, setGateOpen] = useState(false);
  const [processingTier, setProcessingTier] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const plans: PricingPlan[] = [
    {
      name: "Free",
      tier: "free",
      price: 0,
      color: "#FFFFFF",
      glowColor: "#FFFFFF",
      icon: <Star size={20} />,
      cta: "Get started",
      features: [
        "Access to free modules",
        "Basic DSA notes",
        "Community Discord access",
        "Free resources download",
      ],
    },
    {
      name: "Basic",
      tier: "basic",
      price: settings?.basicPriceINR || 149,
      color: "#FFFFFF",
      glowColor: "#FFFFFF",
      icon: <Zap size={20} />,
      cta: "Go Basic",
      isPopular: true,
      features: [
        "Everything in Free",
        "All coding modules",
        "Premium PDF resources",
        "Project guides & templates",
        "Priority support",
        "New content first",
      ],
    },
    {
      name: "Premium",
      tier: "premium",
      price: settings?.premiumPriceINR || 349,
      color: "#FFFFFF",
      glowColor: "#FFFFFF",
      icon: <Crown size={20} />,
      cta: "Go Premium",
      features: [
        "Everything in Basic",
        "1-on-1 mentorship sessions",
        "Resume review",
        "Mock interview prep",
        "Exclusive Discord channel",
        "Lifetime resource access",
        "Early beta features",
      ],
    },
  ];

  const userRank = user?.role === "admin" ? 99 : TIER_RANK[user?.tier || "free"] ?? 0;

  const handleSelectPlan = async (plan: PricingPlan) => {
    setStatusMessage(null);

    if (plan.price === 0) {
      if (!user) setGateOpen(true);
      return;
    }

    if (!user) {
      setGateOpen(true);
      return;
    }

    const planRank = TIER_RANK[plan.tier] ?? 0;
    if (userRank >= planRank) {
      return;
    }

    setProcessingTier(plan.tier);

    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        setStatusMessage({
          type: "error",
          text: "Could not load Razorpay Checkout. Please check your connection and try again.",
        });
        setProcessingTier(null);
        return;
      }

      const orderRes = await api.post("/payments/create-order", {
        planTier: plan.tier,
        paymentType: "one_time",
      });

      const order = orderRes.data;

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: "GotoCodes",
        description: `${order.planName} Plan — One-time Access`,
        order_id: order.orderId,
        prefill: {
          name: order.prefill?.name || user.name,
          email: order.prefill?.email || user.email,
        },
        notes: {
          planTier: order.planTier,
        },
        theme: {
          color: "#0A0A0A",
        },
        modal: {
          ondismiss: () => {
            setProcessingTier(null);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await api.post("/payments/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await refreshUser();
            onPaymentSuccess?.();
            setStatusMessage({
              type: "success",
              text: `${plan.name} Plan unlocked! Your account has been upgraded.`,
            });
          } catch (err: any) {
            setStatusMessage({
              type: "error",
              text:
                err?.response?.data?.message ||
                "Payment received, awaiting server confirmation. Please refresh in a moment.",
            });
          } finally {
            setProcessingTier(null);
          }
        },
      });

      rzp.on("payment.failed", (resp: any) => {
        setStatusMessage({
          type: "error",
          text: resp?.error?.description || "Payment failed or was cancelled.",
        });
        setProcessingTier(null);
      });

      rzp.open();
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.response?.data?.message || "Unable to start checkout. Please try again.",
      });
      setProcessingTier(null);
    }
  };

  return (
    <section id="pricing" className="py-16 sm:py-24 px-4 sm:px-6 md:px-8 relative overflow-hidden">
      <div
        className="glow-orb w-[500px] h-[400px] top-0 left-1/2 -translate-x-1/2 opacity-5 pointer-events-none"
        style={{ background: "#FFFFFF" }}
      />

      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10 sm:mb-16"
        >
          <div className="badge badge-violet mb-4 mx-auto" style={{ display: "inline-flex" }}>
            <Crown size={11} />
            Pricing
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-3 sm:mb-4" style={{ fontFamily: "Space Grotesk" }}>
            Invest in your{" "}
            <span className="text-white">future.</span>
          </h2>
          <p className="text-sm sm:text-lg max-w-xl mx-auto" style={{ color: "var(--mist-dim)" }}>
            Start free, scale when ready. One-time unlock via UPI, Cards &amp; Netbanking — no hidden fees.
          </p>
        </motion.div>

        {statusMessage && (
          <div
            className={`max-w-xl mx-auto mb-8 p-4 rounded-xl border flex items-center gap-3 text-sm ${
              statusMessage.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {statusMessage.type === "success" ? (
              <CheckCircle2 size={18} className="flex-shrink-0" />
            ) : (
              <AlertCircle size={18} className="flex-shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {plans.map((plan, i) => {
            const planRank = TIER_RANK[plan.tier] ?? 0;
            const isOwned = Boolean(user && userRank >= planRank && plan.tier !== "free");
            const isCurrentFree = Boolean(user && userRank === 0 && plan.tier === "free");
            const isLoading = processingTier === plan.tier;

            let buttonLabel = plan.cta;
            if (isLoading) buttonLabel = "Opening Checkout...";
            else if (user?.role === "admin" && plan.tier !== "free") buttonLabel = "Admin Access";
            else if (isOwned) buttonLabel = user?.tier === plan.tier ? "Current Plan" : "Included";
            else if (isCurrentFree) buttonLabel = "Current Plan";

            return (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12 }}
                className="w-full flex flex-col"
              >
                <div className="card-glow p-7 h-full flex flex-col relative overflow-hidden">
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md flex items-center justify-center bg-white/10 text-white">
                        {plan.icon}
                      </div>
                      <div>
                        <h3 className="font-bold text-lg text-white" style={{ fontFamily: "Space Grotesk" }}>
                          {plan.name}
                        </h3>
                      </div>
                    </div>
                    {plan.isPopular && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white text-black">
                        Popular
                      </span>
                    )}
                  </div>

                  <div className="mb-6">
                    <span className="text-4xl font-bold text-white" style={{ fontFamily: "Space Grotesk" }}>
                      {plan.price === 0 ? "Free" : `₹${plan.price}`}
                    </span>
                    {plan.price > 0 && (
                      <span className="text-sm ml-2" style={{ color: "var(--mist-dim)" }}>
                        one-time
                      </span>
                    )}
                  </div>

                  <ul className="space-y-3 flex-1 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-sm text-neutral-300">
                        <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 bg-white/15 text-white">
                          <Check size={10} />
                        </div>
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <Button3D
                    size="md"
                    variant={plan.tier === "free" || isOwned ? "ghost" : "primary"}
                    className="w-full"
                    disabled={isLoading || isOwned || isCurrentFree}
                    onClick={() => handleSelectPlan(plan)}
                    style={{ justifyContent: "center" }}
                  >
                    {isLoading && <Loader2 size={14} className="animate-spin mr-1.5" />}
                    {buttonLabel}
                  </Button3D>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-neutral-500 font-mono">
          <ShieldCheck size={14} className="text-neutral-400" />
          <span>Secured by Razorpay · UPI, Debit/Credit Cards &amp; Netbanking</span>
        </div>
      </div>

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} />
    </section>
  );
}
