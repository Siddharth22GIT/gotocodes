import express from "express";
import Module from "../models/Module.js";
import Resource from "../models/Resource.js";
import Announcement from "../models/Announcement.js";
import SiteSettings from "../models/SiteSettings.js";
import User from "../models/User.js";
import ResourceType from "../models/ResourceType.js";
import ShortVideo from "../models/ShortVideo.js";
import Transaction from "../models/Transaction.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();
router.use(protect, adminOnly);

// ---------- Dashboard summary ----------
router.get("/summary", async (req, res) => {
  const [users, modules, resources, announcements, paidStats] = await Promise.all([
    User.countDocuments(),
    Module.countDocuments(),
    Resource.countDocuments(),
    Announcement.countDocuments(),
    Transaction.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, totalRevenueINR: { $sum: "$amountINR" }, paidCount: { $sum: 1 } } },
    ]),
  ]);
  const tierCounts = await User.aggregate([{ $group: { _id: "$tier", count: { $sum: 1 } } }]);
  const revenueData = paidStats[0] || { totalRevenueINR: 0, paidCount: 0 };
  res.json({
    users,
    modules,
    resources,
    announcements,
    tierCounts,
    totalRevenueINR: revenueData.totalRevenueINR,
    paidTransactionsCount: revenueData.paidCount,
  });
});

// ---------- Transactions & Revenue ----------
router.get("/transactions", async (req, res) => {
  try {
    const transactions = await Transaction.find()
      .populate("user", "name email tier role")
      .select("-gatewaySignature")
      .sort({ createdAt: -1 })
      .limit(200);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let totalRevenueINR = 0;
    let thisMonthRevenueINR = 0;
    let paidCount = 0;
    let failedCount = 0;
    let createdCount = 0;

    for (const tx of transactions) {
      if (tx.status === "paid") {
        totalRevenueINR += tx.amountINR || 0;
        paidCount += 1;
        if (tx.paidAt && new Date(tx.paidAt) >= monthStart) {
          thisMonthRevenueINR += tx.amountINR || 0;
        }
      } else if (tx.status === "failed") {
        failedCount += 1;
      } else if (tx.status === "created") {
        createdCount += 1;
      }
    }

    const paidTransactions = transactions.filter((tx) => tx.status === "paid");

    res.json({
      transactions: paidTransactions,
      stats: {
        totalRevenueINR,
        thisMonthRevenueINR,
        totalTransactions: paidTransactions.length,
        paidCount,
        failedCount,
        createdCount,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Could not load transactions.", error: err.message });
  }
});

// ---------- Modules CRUD ----------
router.get("/modules", async (req, res) => {
  // Purge prebuilt modules if present
  try {
    const prebuiltTitles = [
      "DSA Mastery: 0 to 100",
      "C++ STL Blueprint & Speed",
      "MERN Production Architecture",
    ];
    await Module.deleteMany({ title: { $in: prebuiltTitles } });
  } catch (e) {}

  res.json(await Module.find().sort({ order: 1, createdAt: 1 }));
});

router.post("/modules", async (req, res) => {
  try {
    const mod = await Module.create(req.body);
    res.status(201).json(mod);
  } catch (err) {
    res.status(400).json({ message: "Could not create module.", error: err.message });
  }
});

router.put("/modules/:id", async (req, res) => {
  const mod = await Module.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!mod) return res.status(404).json({ message: "Module not found." });
  res.json(mod);
});

router.delete("/modules/:id", async (req, res) => {
  await Module.findByIdAndDelete(req.params.id);
  res.json({ message: "Module deleted." });
});

// ---------- Resources CRUD ----------
router.get("/resources", async (req, res) => res.json(await Resource.find().sort({ createdAt: -1 })));

router.post("/resources", async (req, res) => {
  try {
    const resource = await Resource.create(req.body);
    res.status(201).json(resource);
  } catch (err) {
    res.status(400).json({ message: "Could not create resource.", error: err.message });
  }
});

router.put("/resources/:id", async (req, res) => {
  const resource = await Resource.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!resource) return res.status(404).json({ message: "Resource not found." });
  res.json(resource);
});

router.delete("/resources/:id", async (req, res) => {
  await Resource.findByIdAndDelete(req.params.id);
  res.json({ message: "Resource deleted." });
});

// ---------- Announcements CRUD ----------
router.get("/announcements", async (req, res) => res.json(await Announcement.find().sort({ createdAt: -1 })));

router.post("/announcements", async (req, res) => {
  const a = await Announcement.create(req.body);
  res.status(201).json(a);
});

router.put("/announcements/:id", async (req, res) => {
  const a = await Announcement.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!a) return res.status(404).json({ message: "Announcement not found." });
  res.json(a);
});

router.delete("/announcements/:id", async (req, res) => {
  await Announcement.findByIdAndDelete(req.params.id);
  res.json({ message: "Announcement deleted." });
});

// ---------- Site settings ----------
router.put("/settings", async (req, res) => {
  const update = {};
  if (typeof req.body.aboutText === "string") update.aboutText = req.body.aboutText;
  if (typeof req.body.aboutVideoUrl === "string") update.aboutVideoUrl = req.body.aboutVideoUrl;
  if (req.body.basicPriceINR !== undefined) {
    const basic = Number(req.body.basicPriceINR);
    if (!Number.isFinite(basic) || basic < 1) {
      return res.status(400).json({ message: "Basic plan price must be at least ₹1." });
    }
    update.basicPriceINR = Math.round(basic);
  }
  if (req.body.premiumPriceINR !== undefined) {
    const premium = Number(req.body.premiumPriceINR);
    if (!Number.isFinite(premium) || premium < 1) {
      return res.status(400).json({ message: "Premium plan price must be at least ₹1." });
    }
    update.premiumPriceINR = Math.round(premium);
  }

  const settings = await SiteSettings.findOneAndUpdate({ key: "main" }, update, {
    new: true,
    upsert: true,
    runValidators: true,
  });
  res.json(settings);
});

// ---------- Users (view + manually grant tier) ----------
router.get("/users", async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json(users);
});

router.put("/users/:id/tier", async (req, res) => {
  const { tier, tierExpiresAt } = req.body;
  if (!["free", "basic", "premium"].includes(tier)) {
    return res.status(400).json({ message: "Tier must be free, basic, or premium." });
  }
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { tier, tierExpiresAt: tierExpiresAt || null },
    { new: true }
  ).select("-password");
  if (!user) return res.status(404).json({ message: "User not found." });
  res.json(user);
});

// ---------- Resource Types CRUD ----------
router.get("/resource-types", async (req, res) => {
  const types = await ResourceType.find().sort({ createdAt: 1 });
  res.json(types);
});

router.post("/resource-types", async (req, res) => {
  try {
    const type = await ResourceType.create(req.body);
    res.status(201).json(type);
  } catch (err) {
    res.status(400).json({ message: "Could not create resource type.", error: err.message });
  }
});

router.put("/resource-types/:id", async (req, res) => {
  const type = await ResourceType.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!type) return res.status(404).json({ message: "Resource type not found." });
  res.json(type);
});

router.delete("/resource-types/:id", async (req, res) => {
  await ResourceType.findByIdAndDelete(req.params.id);
  res.json({ message: "Resource type deleted." });
});

// ---------- Short Videos CRUD ----------
router.get("/shortvideos", async (req, res) => {
  const videos = await ShortVideo.find().sort({ order: 1, createdAt: -1 });
  res.json(videos);
});

router.post("/shortvideos", async (req, res) => {
  try {
    const video = await ShortVideo.create(req.body);
    res.status(201).json(video);
  } catch (err) {
    res.status(400).json({ message: "Could not create short video.", error: err.message });
  }
});

router.put("/shortvideos/:id", async (req, res) => {
  const video = await ShortVideo.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!video) return res.status(404).json({ message: "Short video not found." });
  res.json(video);
});

router.delete("/shortvideos/:id", async (req, res) => {
  await ShortVideo.findByIdAndDelete(req.params.id);
  res.json({ message: "Short video deleted." });
});

export default router;
