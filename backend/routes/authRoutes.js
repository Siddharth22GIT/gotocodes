import express from "express";
import crypto from "crypto";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import { protect } from "../middleware/auth.js";
import { sendPasswordResetOtpEmail } from "../utils/mailer.js";

const router = express.Router();

// @route POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, avatarSeed } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are all required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        message: "The email you're using is already a member of the gotocodes gang.",
      });
    }

    const isAdmin = normalizedEmail === "admin@gotocodes.dev";
    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: isAdmin ? "admin" : "student",
      tier: isAdmin ? "premium" : "free",
      avatarSeed: avatarSeed || (isAdmin ? "admin-crown" : "pixel-wizard"),
    });
    res.status(201).json({ user: user.toSafeObject(), token: generateToken(user._id) });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        message: "The email you're using is already a member of the gotocodes gang.",
      });
    }
    res.status(500).json({ message: "Could not create account.", error: err.message });
  }
});

// @route POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = (email || "").toLowerCase().trim();

    let user = await User.findOne({ email: normalizedEmail });

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: "Incorrect email or password." });
    }
    res.json({ user: user.toSafeObject(), token: generateToken(user._id) });
  } catch (err) {
    res.status(500).json({ message: "Login failed.", error: err.message });
  }
});

// @route GET /api/auth/me
router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user.toSafeObject ? req.user.toSafeObject() : req.user });
});

// @route PUT /api/auth/profile
router.put("/profile", protect, async (req, res) => {
  try {
    const { name, avatarSeed } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found." });

    if (name && name.trim()) user.name = name.trim();
    if (avatarSeed) user.avatarSeed = avatarSeed;

    await user.save();
    res.json({ user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: "Could not update profile.", error: err.message });
  }
});

// @route PUT /api/auth/change-password
router.put("/change-password", protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword) {
      return res.status(400).json({ message: "Current password is required." });
    }
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters." });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found." });

    if (!(await user.matchPassword(currentPassword))) {
      return res.status(400).json({ message: "Current password does not match." });
    }

    user.password = newPassword;
    await user.save();
    res.json({ message: "Password updated successfully." });
  } catch (err) {
    res.status(500).json({ message: "Could not update password.", error: err.message });
  }
});

function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp).trim()).digest("hex");
}

function safeOtpMatch(expectedHash, providedOtp) {
  if (!expectedHash || !providedOtp) return false;
  const providedHash = hashOtp(providedOtp);
  const a = Buffer.from(expectedHash, "utf8");
  const b = Buffer.from(providedHash, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// @route POST /api/auth/forgot-password/send-otp
router.post("/forgot-password/send-otp", async (req, res) => {
  try {
    const normalizedEmail = (req.body.email || "").toLowerCase().trim();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      return res.status(400).json({ message: "Please enter a valid registered email address." });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: "No account found with this email address." });
    }

    // 30-second cooldown to prevent spam
    if (user.resetOtpLastSentAt && Date.now() - new Date(user.resetOtpLastSentAt).getTime() < 30_000) {
      const waitSec = Math.ceil((30_000 - (Date.now() - new Date(user.resetOtpLastSentAt).getTime())) / 1000);
      return res.status(429).json({
        message: `Please wait ${waitSec}s before requesting another OTP.`,
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    user.resetOtpHash = hashOtp(otp);
    user.resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = new Date();
    await user.save();

    try {
      await sendPasswordResetOtpEmail({
        to: user.email,
        name: user.name,
        otp,
      });
    } catch (mailErr) {
      // Clear OTP fields if email dispatch fails so user can retry immediately
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      user.resetOtpLastSentAt = null;
      await user.save();
      return res.status(503).json({
        message: mailErr.message || "Could not send OTP email. Please try again shortly.",
      });
    }

    res.json({
      message: "OTP sent to your registered email address.",
      expiresInMinutes: 10,
    });
  } catch (err) {
    res.status(500).json({ message: "Could not send OTP.", error: err.message });
  }
});

// @route POST /api/auth/forgot-password/verify-otp
router.post("/forgot-password/verify-otp", async (req, res) => {
  try {
    const normalizedEmail = (req.body.email || "").toLowerCase().trim();
    const otp = String(req.body.otp || "").trim();

    if (!normalizedEmail || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "Please enter a valid 6-digit OTP." });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
      return res.status(400).json({ message: "No active OTP request found. Please request a new OTP." });
    }

    if (new Date(user.resetOtpExpiresAt) < new Date()) {
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      await user.save();
      return res.status(400).json({ message: "OTP has expired. Please request a new one." });
    }

    if ((user.resetOtpAttempts || 0) >= 5) {
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      await user.save();
      return res.status(429).json({ message: "Too many incorrect attempts. Please request a new OTP." });
    }

    if (!safeOtpMatch(user.resetOtpHash, otp)) {
      user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: "Incorrect OTP. Please check your email and try again." });
    }

    res.json({ verified: true, message: "OTP verified successfully." });
  } catch (err) {
    res.status(500).json({ message: "Could not verify OTP.", error: err.message });
  }
});

// @route POST /api/auth/forgot-password/reset
router.post("/forgot-password/reset", async (req, res) => {
  try {
    const normalizedEmail = (req.body.email || "").toLowerCase().trim();
    const otp = String(req.body.otp || "").trim();
    const newPassword = req.body.newPassword || "";

    if (!normalizedEmail || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "Invalid email or OTP." });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters." });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
      return res.status(400).json({ message: "OTP session expired. Please request a new OTP." });
    }

    if (new Date(user.resetOtpExpiresAt) < new Date()) {
      user.resetOtpHash = null;
      user.resetOtpExpiresAt = null;
      await user.save();
      return res.status(400).json({ message: "OTP has expired. Please request a new one." });
    }

    if ((user.resetOtpAttempts || 0) >= 5 || !safeOtpMatch(user.resetOtpHash, otp)) {
      return res.status(400).json({ message: "Invalid or expired OTP." });
    }

    user.password = newPassword;
    user.resetOtpHash = null;
    user.resetOtpExpiresAt = null;
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = null;
    await user.save();

    res.json({ message: "Password reset successfully! You can now log in." });
  } catch (err) {
    res.status(500).json({ message: "Could not reset password.", error: err.message });
  }
});

export default router;
