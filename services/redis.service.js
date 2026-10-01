const { createClient } = require("redis");

let client = null;
let isConnected = false;

const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

if (process.env.REDIS_URL) {
  try {
    client = createClient({ url: redisUrl });

    client.on("error", (err) => {
      console.error("\x1b[31m[Redis Error]\x1b[0m Client error:", err.message);
      isConnected = false;
    });

    client.on("connect", () => {
      console.log("\x1b[32m[Redis]\x1b[0m Client connecting...");
    });

    client.on("ready", () => {
      console.log("\x1b[32m[Redis]\x1b[0m Client ready and connected.");
      isConnected = true;
    });

    client.on("end", () => {
      console.warn("\x1b[33m[Redis Warning]\x1b[0m Connection closed.");
      isConnected = false;
    });

    client.connect().catch((err) => {
      console.error("\x1b[31m[Redis Error]\x1b[0m Initial connection failed:", err.message);
      isConnected = false;
    });
  } catch (err) {
    console.error("Failed to initialize Redis client:", err.message);
  }
} else {
  console.log("\x1b[33m[Redis Info]\x1b[0m REDIS_URL not set. Redis caching disabled.");
}

/**
 * Get value from cache
 */
async function get(key) {
  if (!isConnected || !client) return null;
  try {
    const value = await client.get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    console.error(`[Redis Error] Failed to GET key "${key}":`, err.message);
    return null;
  }
}

/**
 * Set value in cache with optional TTL (seconds)
 */
async function set(key, value, ttlSeconds = 3600) {
  if (!isConnected || !client) return false;
  try {
    const serializedValue = JSON.stringify(value);
    if (ttlSeconds) {
      await client.set(key, serializedValue, { EX: ttlSeconds });
    } else {
      await client.set(key, serializedValue);
    }
    return true;
  } catch (err) {
    console.error(`[Redis Error] Failed to SET key "${key}":`, err.message);
    return false;
  }
}

/**
 * Delete value from cache
 */
async function del(key) {
  if (!isConnected || !client) return false;
  try {
    await client.del(key);
    return true;
  } catch (err) {
    console.error(`[Redis Error] Failed to DEL key "${key}":`, err.message);
    return false;
  }
}

/**
 * Express Caching Middleware
 * @param {number} ttlSeconds Time-to-live in seconds
 */
function cacheMiddleware(ttlSeconds = 3600) {
  return async (req, res, next) => {
    if (!isConnected || !client) {
      return next();
    }

    const key = `cache:${req.originalUrl || req.url}`;
    try {
      const cachedResponse = await get(key);
      if (cachedResponse) {
        console.log(`\x1b[32m[Redis Cache Hit]\x1b[0m URL: ${req.originalUrl}`);
        return res.status(200).json(cachedResponse);
      }

      // Intercept res.json to capture response and cache it
      const originalJson = res.json;
      res.json = function (body) {
        // Only cache successful status codes and truthy bodies
        if (res.statusCode >= 200 && res.statusCode < 300 && body && body.status !== false) {
          set(key, body, ttlSeconds).catch((err) => {
            console.error(`[Redis Cache Error] Failed to async set cache for ${key}:`, err.message);
          });
        }
        return originalJson.call(this, body);
      };
      next();
    } catch (err) {
      console.error("[Redis Middleware Error]:", err.message);
      next();
    }
  };
}

module.exports = {
  get,
  set,
  del,
  cacheMiddleware,
  isConnected: () => isConnected,
  getClient: () => client,
};
