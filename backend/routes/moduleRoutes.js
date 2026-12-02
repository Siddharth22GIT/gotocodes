import express from "express";
import mongoose from "mongoose";
import Module from "../models/Module.js";
import { optionalAuth, hasTierAccess } from "../middleware/auth.js";

const router = express.Router();

// One-time cleanup helper to purge the 3 prebuilt modules if present in database
let cleanedPrebuilt = false;
const cleanPrebuiltModules = async () => {
  if (cleanedPrebuilt) return;
  try {
    const prebuiltTitles = [
      "DSA Mastery: 0 to 100",
      "C++ STL Blueprint & Speed",
      "MERN Production Architecture",
    ];
    await Module.deleteMany({ title: { $in: prebuiltTitles } });
    cleanedPrebuilt = true;
  } catch (err) {
    // ignore if db not connected yet
  }
};

// Strip content the user isn't entitled to, but still show titles/structure (locked).
const sanitizeModule = (moduleDoc, user) => {
  const mod = moduleDoc.toObject();
  const userTier = user ? user.tier : "free";
  const userRole = user ? user.role : "student";
  const tierExpiresAt = user ? user.tierExpiresAt : null;

  const moduleUnlocked = hasTierAccess(userTier, mod.tier || "free", userRole, tierExpiresAt);
  mod.locked = !moduleUnlocked;

  mod.readingMaterials = (mod.readingMaterials || []).map((item) => ({
    ...item,
    fileUrl: moduleUnlocked ? item.fileUrl : "",
    locked: !moduleUnlocked,
  }));

  mod.shortVideos = (mod.shortVideos || []).map((item) => ({
    ...item,
    instagramLink: moduleUnlocked ? item.instagramLink : "",
    locked: !moduleUnlocked,
  }));

  mod.handwrittenNotes = (mod.handwrittenNotes || []).map((item) => ({
    ...item,
    fileUrl: moduleUnlocked ? item.fileUrl : "",
    locked: !moduleUnlocked,
  }));

  mod.lessons = (mod.lessons || []).map((lesson) => {
    const lessonUnlocked =
      moduleUnlocked && hasTierAccess(userTier, lesson.tier || "free", userRole, tierExpiresAt);
    return {
      ...lesson,
      content: lessonUnlocked ? lesson.content : "",
      videoUrl: lessonUnlocked ? lesson.videoUrl : "",
      locked: !lessonUnlocked,
    };
  });

  return mod;
};

// @route GET /api/modules  (list, lightweight)
router.get("/", optionalAuth, async (req, res) => {
  await cleanPrebuiltModules();
  const modules = await Module.find().sort({ order: 1, createdAt: 1 });
  const userTier = req.user ? req.user.tier : "free";
  const userRole = req.user ? req.user.role : "student";
  const tierExpiresAt = req.user ? req.user.tierExpiresAt : null;

  const result = modules.map((m) => {
    const obj = m.toObject();
    const moduleUnlocked = hasTierAccess(userTier, obj.tier || "free", userRole, tierExpiresAt);
    const lessons = (obj.lessons || []).map((l) => ({
      title: l.title,
      tier: l.tier,
      locked: !(moduleUnlocked && hasTierAccess(userTier, l.tier || "free", userRole, tierExpiresAt)),
    }));
    const lessonCount = obj.lessons ? obj.lessons.length : 0;
    const unlockedCount = obj.lessons
      ? obj.lessons.filter((l) => moduleUnlocked && hasTierAccess(userTier, l.tier || "free", userRole, tierExpiresAt)).length
      : 0;
    return {
      ...obj,
      locked: !moduleUnlocked,
      lessons,
      lessonCount,
      unlockedCount,
    };
  });
  res.json(result);
});

// @route GET /api/modules/:slug (full detail, tier-gated content)
router.get("/:slug", optionalAuth, async (req, res) => {
  await cleanPrebuiltModules();
  let mod = await Module.findOne({ slug: req.params.slug });
  if (!mod && mongoose.Types.ObjectId.isValid(req.params.slug)) {
    mod = await Module.findById(req.params.slug);
  }
  if (!mod) return res.status(404).json({ message: "Module not found." });
  res.json(sanitizeModule(mod, req.user));
});

export default router;
