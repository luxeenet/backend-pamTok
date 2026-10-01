/**
 * RedisFeed Service
 * Manages seen-ID tracking and candidate pool caching via Redis.
 * Falls back gracefully to in-memory Maps if Redis is unavailable.
 */

const SEEN_TTL_SECONDS = 72 * 60 * 60;   // 72 hours
const SEEN_MAX_SIZE    = 1000;            // Max tracked IDs per user
const FEED_CACHE_TTL   = 300;             // Ranked feed ID list cache TTL (5 mins)
const POOL_TTL_SECONDS = 30;             // 30 seconds — matches CACHE_TTL

let redisClient = null;

/** Lazy-initialise one shared Redis client. */
async function getRedis() {
  if (redisClient && redisClient.isOpen) return redisClient;
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;
  try {
    const { createClient } = require("redis");
    redisClient = createClient({ url: redisUrl });
    redisClient.on("error", (err) => {
      console.warn("[RedisFeed] Redis error (non-fatal):", err.message);
    });
    await redisClient.connect();
    console.log("[RedisFeed] Connected to Redis for feed services.");
    return redisClient;
  } catch (err) {
    console.warn("[RedisFeed] Redis unavailable, using in-memory fallback:", err.message);
    redisClient = null;
    return null;
  }
}

// ─── In-Memory Fallback ───────────────────────────────────────────────────────
const _memSeenSets   = new Map(); // userId → Set<string>
const _memPoolCache  = new Map(); // cacheKey → { data, ts }
const _memFeedCache  = new Map(); // userId → { rankedPostIds, ts }
const _MEM_POOL_TTL  = POOL_TTL_SECONDS * 1000;
const _MEM_FEED_TTL  = FEED_CACHE_TTL * 1000;

// ─── Deliverables: Seen-ID Tracking & Caching ───────────────────────────────

/**
 * Persist/append an array of post/video IDs to the user's seen set.
 */
async function addSeenPosts(userId, postIds) {
  if (!userId || !postIds || postIds.length === 0) return;
  const key = `seen:${userId}`;
  const redis = await getRedis();
  try {
    if (redis) {
      const now = Date.now();
      const members = postIds.map((id) => ({ score: now, value: id.toString() }));
      await redis.zAdd(key, members);
      const total = await redis.zCard(key);
      if (total > SEEN_MAX_SIZE) {
        await redis.zRemRangeByRank(key, 0, total - SEEN_MAX_SIZE - 1);
      }
      await redis.expire(key, SEEN_TTL_SECONDS);
    } else {
      let set = _memSeenSets.get(userId.toString());
      if (!set) {
        set = new Set();
        _memSeenSets.set(userId.toString(), set);
      }
      postIds.forEach((id) => set.add(id.toString()));
      if (set.size > SEEN_MAX_SIZE) {
        const excess = [...set].slice(0, set.size - SEEN_MAX_SIZE);
        excess.forEach((id) => set.delete(id));
      }
    }
  } catch (err) {
    console.warn("[RedisFeed] addSeenPosts error:", err.message);
  }
}

/**
 * Retrieve the set of seen post IDs.
 */
async function getSeenPosts(userId) {
  if (!userId) return new Set();
  const key = `seen:${userId}`;
  const redis = await getRedis();
  try {
    if (redis) {
      const members = await redis.zRange(key, 0, -1);
      return new Set(members);
    }
  } catch (err) {
    console.warn("[RedisFeed] getSeenPosts error:", err.message);
  }
  return _memSeenSets.get(userId.toString()) || new Set();
}

/**
 * Slice page & limit from cached ranked feed post ID list.
 */
async function getCachedFeed(userId, page, limit, cacheKey = "") {
  if (!userId) return null;
  const key = `user:feed:${userId}${cacheKey ? ":" + cacheKey : ""}`;
  const redis = await getRedis();
  try {
    if (redis) {
      const exists = await redis.exists(key);
      if (!exists) return null;
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + limit - 1;
      const ids = await redis.lRange(key, startIdx, endIdx);
      return ids;
    }
  } catch (err) {
    console.warn("[RedisFeed] getCachedFeed error:", err.message);
  }

  const memKey = `${userId.toString()}${cacheKey ? ":" + cacheKey : ""}`;
  const entry = _memFeedCache.get(memKey);
  if (entry && Date.now() - entry.ts < _MEM_FEED_TTL) {
    const startIdx = (page - 1) * limit;
    return entry.rankedPostIds.slice(startIdx, startIdx + limit);
  }
  return null;
}

/**
 * Cache full list of ranked post IDs.
 */
async function setCachedFeed(userId, rankedPostIds, cacheKey = "") {
  if (!userId || !rankedPostIds) return;
  const key = `user:feed:${userId}${cacheKey ? ":" + cacheKey : ""}`;
  const redis = await getRedis();
  try {
    if (redis) {
      await redis.del(key);
      if (rankedPostIds.length > 0) {
        await redis.rPush(key, rankedPostIds.map(id => id.toString()));
        await redis.expire(key, FEED_CACHE_TTL);
      }
    } else {
      const memKey = `${userId.toString()}${cacheKey ? ":" + cacheKey : ""}`;
      _memFeedCache.set(memKey, {
        rankedPostIds: rankedPostIds.map(id => id.toString()),
        ts: Date.now()
      });
    }
  } catch (err) {
    console.warn("[RedisFeed] setCachedFeed error:", err.message);
  }
}

/**
 * Clear cached feed ID list (on pull-to-refresh or user actions).
 */
async function clearUserFeedCache(userId, cacheKey = "") {
  if (!userId) return;
  const key = `user:feed:${userId}${cacheKey ? ":" + cacheKey : ""}`;
  const redis = await getRedis();
  try {
    if (redis) {
      await redis.del(key);
    } else {
      const memKey = `${userId.toString()}${cacheKey ? ":" + cacheKey : ""}`;
      _memFeedCache.delete(memKey);
    }
  } catch (err) {
    console.warn("[RedisFeed] clearUserFeedCache error:", err.message);
  }
}

/**
 * Drop last 2h of Redis-tracked seen IDs so fresh items show up on pull-to-refresh.
 */
async function purgeFreshSeenOnRefresh(userId) {
  if (!userId) return;
  const key = `seen:${userId}`;
  const redis = await getRedis();
  try {
    if (redis) {
      const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
      await redis.zRemRangeByScore(key, twoHoursAgo, "+inf");
    } else {
      _memSeenSets.delete(userId.toString());
    }
  } catch (err) {
    console.warn("[RedisFeed] purgeFreshSeenOnRefresh error:", err.message);
  }
}

// ─── Candidate Pool Cache API ─────────────────────────────────────────────────

async function cacheCandidatePool(cacheKey, posts) {
  const redis = await getRedis();
  try {
    if (redis) {
      await redis.setEx(`feed:pool:${cacheKey}`, POOL_TTL_SECONDS, JSON.stringify(posts));
    } else {
      _memPoolCache.set(cacheKey, { data: posts, ts: Date.now() });
    }
  } catch (err) {
    console.warn("[RedisFeed] cacheCandidatePool error:", err.message);
  }
}

async function getCandidatePool(cacheKey) {
  const redis = await getRedis();
  try {
    if (redis) {
      const raw = await redis.get(`feed:pool:${cacheKey}`);
      if (raw) return JSON.parse(raw);
      return null;
    }
  } catch (err) {
    console.warn("[RedisFeed] getCandidatePool error:", err.message);
  }
  const entry = _memPoolCache.get(cacheKey);
  if (entry && Date.now() - entry.ts < _MEM_POOL_TTL) return entry.data;
  return null;
}

async function invalidateCandidatePools() {
  const redis = await getRedis();
  try {
    if (redis) {
      const keys = await redis.keys("feed:pool:*");
      if (keys.length > 0) await redis.del(keys);
    } else {
      _memPoolCache.clear();
    }
  } catch (err) {
    console.warn("[RedisFeed] invalidateCandidatePools error:", err.message);
  }
}

module.exports = {
  addSeenPosts,
  getSeenPosts,
  getCachedFeed,
  setCachedFeed,
  clearUserFeedCache,
  purgeFreshSeenOnRefresh,
  cacheCandidatePool,
  getCandidatePool,
  invalidateCandidatePools,
};
