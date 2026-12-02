import express from "express";
import SiteSettings from "../models/SiteSettings.js";

const router = express.Router();

// @route GET /api/settings
// Returns public site settings without exposing any personal payment/UPI details
router.get("/", async (req, res) => {
  let settings = await SiteSettings.findOne({ key: "main" });
  if (!settings) settings = await SiteSettings.create({ key: "main" });
  res.json({
    key: settings.key,
    aboutVideoUrl: settings.aboutVideoUrl || "",
    aboutText: settings.aboutText || "",
    basicPriceINR: settings.basicPriceINR ?? 149,
    premiumPriceINR: settings.premiumPriceINR ?? 349,
  });
});

export default router;
