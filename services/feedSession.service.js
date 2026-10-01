/**
 * FeedSession Service
 * Manages active session-level served post/video IDs to ensure strict deduplication
 * between paginated feeds ("Load More") within the same scroll session.
 * Resets only on manual pull-to-refresh.
 */

const SESSION_TTL_SECONDS = 1800; // 30 minutes active session life

let redisClient = null;

async function getRedis() {
  if (redisClient && redisClient.isOpen) return redisClient;
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;
  try {
    const { createClient } = require("redis");
    redisClient = createClient({ url: redisUrl });
    redisClient.on("error", (err) => {
      console.warn("[FeedSession] Redis error (non-fatal):", err.message);
    });
    await redisClient.connect();
    return redisClient;
  } catch (err) {
    redisClient = null;
    return null;
  }
}

// In-Memory Fallback
const _memSessionSets = new Map(); // userId -> Set<string>

/**
 * Get all served post IDs in the current session.
 * @param {string} userId
 * @returns {Promise<Set<string>>}
 */
async function getServedSessionIds(userId) {
  if (!userId) return new Set();
  const key = `session:served:${userId}`;
  const redis = await getRedis();
  try {
    if (redis) {
      const members = await redis.sMembers(key);
      return new Set(members);
    }
  } catch (err) {
    console.warn("[FeedSession] getServedSessionIds error:", err.message);
  }
  return _memSessionSets.get(userId.toString()) || new Set();
}

/**
 * Add served post IDs to the session-level set.
 * @param {string} userId
 * @param {Array<string>} postIds
 */
async function addServedSessionIds(userId, postIds) {
  if (!userId || !postIds || postIds.length === 0) return;
  const key = `session:served:${userId}`;
  const redis = await getRedis();
  const stringIds = postIds.map(id => id.toString());
  try {
    if (redis) {
      await redis.sAdd(key, stringIds);
      await redis.expire(key, SESSION_TTL_SECONDS);
      return;
    }
  } catch (err) {
    console.warn("[FeedSession] addServedSessionIds error:", err.message);
  }
  
  let set = _memSessionSets.get(userId.toString());
  if (!set) {
    set = new Set();
    _memSessionSets.set(userId.toString(), set);
  }
  stringIds.forEach(id => set.add(id));
}

/**
 * Clear the session-level served set (manual pull-to-refresh).
 * @param {string} userId
 */
async function clearSession(userId) {
  if (!userId) return;
  const key = `session:served:${userId}`;
  const redis = await getRedis();
  try {
    if (redis) {
      await redis.del(key);
    }
  } catch (err) {
    console.warn("[FeedSession] clearSession error:", err.message);
  }
  _memSessionSets.delete(userId.toString());
}

module.exports = {
  getServedSessionIds,
  addServedSessionIds,
  clearSession,
};
