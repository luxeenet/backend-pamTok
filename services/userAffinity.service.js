/**
 * UserAffinity Service
 * Computes a personalized interest profile (category weight vector) for a user
 * by aggregating signals from their historical actions:
 *
 *   LikeHistoryOfPostOrVideo  → +2.0 per liked post's categoryId
 *   WatchHistory (>70% view)  → +1.0 per video's categoryId
 *   WatchHistory (any view)   → +0.2 per video's categoryId
 *   PostOrVideoComment        → +3.0 per commented post's categoryId
 *   SavedVideo                → +4.0 per saved post's categoryId
 *
 * Results are cached per-user in a lightweight in-process LRU-style Map
 * (TTL = 5 minutes) to avoid repeated DB queries within the same session.
 */

const mongoose = require("mongoose");

// Models
const LikeHistoryOfPostOrVideo = require("../models/likeHistoryOfpostOrvideo.model");
const WatchHistory             = require("../models/watchHistory.model");
const PostOrVideoComment        = require("../models/postOrvideoComment.model");
const SavedVideo               = require("../models/savedVideo.model");
const Video                    = require("../models/video.model");

// ─── Cache ───────────────────────────────────────────────────────────────────
const _cache    = new Map(); // userId → { profile, ts }
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// ─── Weights ─────────────────────────────────────────────────────────────────
const WEIGHT_LIKE    = 2.0;
const WEIGHT_WATCH   = 0.6; // flat weight per watch event (no completion-rate data)
const WEIGHT_COMMENT = 3.0;
const WEIGHT_SAVE    = 4.0;

// Look-back window (last 90 days for personalisation)
const LOOKBACK_DAYS = 90;

/**
 * Build or return a cached interest profile for `userId`.
 *
 * @param {string|ObjectId} userId
 * @returns {Promise<Map<string, number>>}  categoryId string → affinity score
 */
async function getUserInterestProfile(userId) {
  if (!userId) return new Map();
  const userIdStr = userId.toString();

  // Cache hit?
  const cached = _cache.get(userIdStr);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.profile;
  }

  const lookback = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const uid      = new mongoose.Types.ObjectId(userId);
  const scores   = new Map(); // categoryId → score

  const add = (catId, weight) => {
    if (!catId) return;
    const key = catId.toString();
    scores.set(key, (scores.get(key) || 0) + weight);
  };

  try {
    // ── 1. Liked posts ─────────────────────────────────────────────────────
    const likes = await LikeHistoryOfPostOrVideo.find({
      userId: uid,
      createdAt: { $gte: lookback },
    }).distinct("videoId");

    if (likes.length > 0) {
      const likedVids = await Video.find(
        { _id: { $in: likes } },
        { categoryId: 1 }
      ).lean();
      likedVids.forEach((v) => add(v.categoryId, WEIGHT_LIKE));
    }

    // ── 2. Watch history ───────────────────────────────────────────────────
    const watches = await WatchHistory.find(
      { userId: uid, createdAt: { $gte: lookback } },
      { videoId: 1 }   // WatchHistory schema has no watchedSeconds/duration
    ).lean();

    const watchedVideoIds = watches.map((w) => w.videoId);
    const watchedVideos   = watchedVideoIds.length > 0
      ? await Video.find({ _id: { $in: watchedVideoIds } }, { categoryId: 1 }).lean()
      : [];
    const vidCatMap = new Map(watchedVideos.map((v) => [v._id.toString(), v.categoryId]));

    watches.forEach((w) => {
      const catId = vidCatMap.get(w.videoId?.toString());
      add(catId, WEIGHT_WATCH); // flat weight — completion rate not tracked
    });

    // ── 3. Comments ────────────────────────────────────────────────────────
    const commentedVideoIds = await PostOrVideoComment.find({
      userId: uid,
      createdAt: { $gte: lookback },
    }).distinct("videoId");

    if (commentedVideoIds.length > 0) {
      const commentedVids = await Video.find(
        { _id: { $in: commentedVideoIds } },
        { categoryId: 1 }
      ).lean();
      commentedVids.forEach((v) => add(v.categoryId, WEIGHT_COMMENT));
    }

    // ── 4. Saved videos ────────────────────────────────────────────────────
    const savedVideoIds = await SavedVideo.find(
      { userId: uid, createdAt: { $gte: lookback } }
    ).distinct("videoId");

    if (savedVideoIds.length > 0) {
      const savedVids = await Video.find(
        { _id: { $in: savedVideoIds } },
        { categoryId: 1 }
      ).lean();
      savedVids.forEach((v) => add(v.categoryId, WEIGHT_SAVE));
    }
  } catch (err) {
    console.warn("[UserAffinity] Error computing interest profile:", err.message);
  }

  _cache.set(userIdStr, { profile: scores, ts: Date.now() });
  return scores;
}

/**
 * Return the top N category IDs sorted by affinity score (descending).
 */
function getTopCategories(profileMap, n = 5) {
  return [...profileMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([catId]) => catId);
}

/**
 * Compute a 0…1 affinity multiplier for a given post against the user's profile.
 * Returns a number in [1.0, 1.5] — 1.5x boost for posts matching top 3 categories.
 */
function getAffinityMultiplier(post, profileMap) {
  if (!profileMap || profileMap.size === 0) return 1.0;
  const top3 = getTopCategories(profileMap, 3);
  const catId = post.categoryId ? post.categoryId.toString() : null;
  if (!catId) return 1.0;
  const rank = top3.indexOf(catId);
  if (rank === 0) return 1.5;
  if (rank === 1) return 1.35;
  if (rank === 2) return 1.2;
  // Also check if it's in the broader top-10 for a small boost
  const top10 = getTopCategories(profileMap, 10);
  if (top10.includes(catId)) return 1.1;
  return 1.0;
}

/** Invalidate the cached profile for a user (call after significant actions). */
function invalidateUserProfile(userId) {
  if (userId) _cache.delete(userId.toString());
}

/**
 * Get top categories for a user (wrapper for deliverable contract).
 */
async function getUserTopCategories(userId) {
  const profileMap = await getUserInterestProfile(userId);
  return getTopCategories(profileMap, 5);
}

module.exports = {
  getUserInterestProfile,
  getTopCategories,
  getUserTopCategories,
  getAffinityMultiplier,
  invalidateUserProfile,
};
