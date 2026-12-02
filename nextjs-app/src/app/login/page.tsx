"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import Button3D from "@/components/ui/Button3D";
import GlowCard from "@/components/ui/GlowCard";
import ShootingStars from "@/components/ui/ShootingStars";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

type AuthView = "login" | "forgot-email" | "forgot-otp" | "forgot-reset";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [view, setView] = useState<AuthView>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Forgot Password OTP state
  const [resetEmail, setResetEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMsg("");

    try {
      const loggedUser = await login(email, password);
      if (loggedUser?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/");
      }
    } catch (err: any) {
      if (!err?.response) {
        setError(
          "Cannot connect to backend API server. Please make sure the backend is running."
        );
      } else {
        setError(err?.response?.data?.message || "Invalid credentials. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const openForgotFlow = () => {
    setError("");
    setSuccessMsg("");
    setResetEmail(email.trim());
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setView("forgot-email");
  };

  const backToLogin = () => {
    setError("");
    setView("login");
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!resetEmail.trim()) {
      setError("Please enter your registered email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password/send-otp", {
        email: resetEmail.trim(),
      });
      setSuccessMsg(res.data?.message || "OTP sent to your registered email.");
      setResendCooldown(30);
      setView("forgot-otp");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not send OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Please enter the 6-digit OTP sent to your email.");
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/forgot-password/verify-otp", {
        email: resetEmail.trim(),
        otp: otp.trim(),
      });
      setSuccessMsg("OTP verified. Set your new password below.");
      setView("forgot-reset");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Invalid OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password/reset", {
        email: resetEmail.trim(),
        otp: otp.trim(),
        newPassword,
      });
      setEmail(resetEmail.trim());
      setPassword("");
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg(res.data?.message || "Password reset successfully! You can now log in.");
      setView("login");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const headerTitle =
    view === "login"
      ? "Welcome back, dev."
      : view === "forgot-email"
      ? "Reset your password."
      : view === "forgot-otp"
      ? "Verify your email."
      : "Create new password.";

  const headerSubtitle =
    view === "login"
      ? "Log in to continue your streak and access all notes & roadmaps."
      : view === "forgot-email"
      ? "Enter your registered email address and we'll send you a 6-digit OTP."
      : view === "forgot-otp"
      ? `Enter the 6-digit OTP sent to ${resetEmail}.`
      : "Choose a strong new password for your GotoCodes account.";

  return (
    <div className="min-h-screen bg-[var(--ink-900)] text-[var(--mist)] flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      <ShootingStars />

      {/* Glow Orbs */}
      <div
        className="glow-orb w-[500px] h-[400px] -top-20 left-1/3 opacity-5 pointer-events-none"
        style={{ background: "#FFFFFF" }}
      />

      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center mb-3 group">
            <span
              className="font-bold text-3xl text-white group-hover:text-neutral-300 transition-colors"
              style={{ fontFamily: "Space Grotesk" }}
            >
              gotocodes
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-white mb-1" style={{ fontFamily: "Space Grotesk" }}>
            {headerTitle}
          </h1>
          <p className="text-xs text-neutral-400">{headerSubtitle}</p>
        </div>

        {/* Card */}
        <GlowCard className="p-7 rounded-xl border border-white/10">
          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 size={15} className="flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* VIEW 1: LOGIN */}
          {view === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                  <Mail size={13} className="text-white" />
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="dev@gotocodes.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                    <Lock size={13} className="text-white" />
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={openForgotFlow}
                    className="text-[11px] text-white/60 hover:text-white hover:underline transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field text-sm"
                />
              </div>

              <div className="pt-2">
                <Button3D type="submit" disabled={loading} size="lg" className="w-full">
                  {loading && <Loader2 size={15} className="animate-spin mr-1.5" />}
                  {loading ? "Logging in..." : "Log In"}
                  {!loading && <ArrowRight size={16} className="ml-1" />}
                </Button3D>
              </div>
            </form>
          )}

          {/* VIEW 2: FORGOT PASSWORD — ENTER REGISTERED EMAIL */}
          {view === "forgot-email" && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                  <Mail size={13} className="text-white" />
                  Registered Email Address
                </label>
                <input
                  type="email"
                  required
                  autoFocus
                  placeholder="you@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="input-field text-sm"
                />
              </div>

              <div className="pt-2 space-y-3">
                <Button3D type="submit" disabled={loading} size="lg" className="w-full">
                  {loading && <Loader2 size={15} className="animate-spin mr-1.5" />}
                  {loading ? "Sending OTP..." : "Send OTP"}
                  {!loading && <ArrowRight size={16} className="ml-1" />}
                </Button3D>

                <button
                  type="button"
                  onClick={backToLogin}
                  className="w-full py-2 text-xs text-neutral-400 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ArrowLeft size={13} /> Back to Log In
                </button>
              </div>
            </form>
          )}

          {/* VIEW 3: FORGOT PASSWORD — VERIFY 6-DIGIT OTP */}
          {view === "forgot-otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                  <KeyRound size={13} className="text-white" />
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="input-field text-center text-xl tracking-[0.5em] font-mono font-bold"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setSuccessMsg("");
                    setView("forgot-email");
                  }}
                  className="text-neutral-400 hover:text-white transition-colors"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={loading || resendCooldown > 0}
                  onClick={() => handleSendOtp()}
                  className="text-white/80 hover:text-white disabled:text-neutral-500 disabled:cursor-not-allowed font-semibold transition-colors"
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : "Resend OTP"}
                </button>
              </div>

              <div className="pt-2 space-y-3">
                <Button3D type="submit" disabled={loading || otp.length !== 6} size="lg" className="w-full">
                  {loading && <Loader2 size={15} className="animate-spin mr-1.5" />}
                  {loading ? "Verifying..." : "Verify OTP"}
                  {!loading && <ArrowRight size={16} className="ml-1" />}
                </Button3D>

                <button
                  type="button"
                  onClick={backToLogin}
                  className="w-full py-2 text-xs text-neutral-400 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ArrowLeft size={13} /> Back to Log In
                </button>
              </div>
            </form>
          )}

          {/* VIEW 4: FORGOT PASSWORD — SET NEW PASSWORD */}
          {view === "forgot-reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                  <Lock size={13} className="text-white" />
                  New Password (min 6 chars)
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    required
                    autoFocus
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input-field text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                  <Lock size={13} className="text-white" />
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-field text-sm"
                />
              </div>

              <div className="pt-2 space-y-3">
                <Button3D type="submit" disabled={loading} size="lg" className="w-full">
                  {loading && <Loader2 size={15} className="animate-spin mr-1.5" />}
                  {loading ? "Resetting..." : "Reset Password"}
                  {!loading && <ArrowRight size={16} className="ml-1" />}
                </Button3D>

                <button
                  type="button"
                  onClick={backToLogin}
                  className="w-full py-2 text-xs text-neutral-400 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ArrowLeft size={13} /> Back to Log In
                </button>
              </div>
            </form>
          )}

          {view === "login" && (
            <p className="text-center text-xs text-neutral-400 mt-6">
              New to GotoCodes?{" "}
              <Link href="/register" className="font-bold text-white hover:underline">
                Create an account
              </Link>
            </p>
          )}
        </GlowCard>
      </div>
    </div>
  );
}
