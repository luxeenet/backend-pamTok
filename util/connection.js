"use strict";

const mongoose = require("mongoose");

const MONGO_URI = process.env.MongoDb_Connection_String;

if (!MONGO_URI) {
  console.error(
    "\x1b[31m[MongoDB] MongoDb_Connection_String is not configured.\x1b[0m"
  );
  throw new Error("MongoDb_Connection_String is required");
}

const mongooseOptions = {
  maxPoolSize: 100,
  minPoolSize: 10,

  // Do not wait 10 seconds for a DB operation while MongoDB is unavailable.
  serverSelectionTimeoutMS: 5000,

  // Socket inactivity timeout.
  socketTimeoutMS: 45000,

  // Keep connections alive.
  heartbeatFrequencyMS: 10000,

  // Important:
  // Do not buffer database operations while disconnected.
  bufferCommands: false,

  // Retry writes when the MongoDB topology temporarily changes.
  retryWrites: true,

  // MongoDB driver retry behavior.
  connectTimeoutMS: 5000,
};

let connectingPromise = null;

const db = mongoose.connection;

/**
 * Current MongoDB readiness state.
 *
 * Possible values:
 * 0 = disconnected
 * 1 = connected
 * 2 = connecting
 * 3 = disconnecting
 */
function getMongoState() {
  return mongoose.connection.readyState;
}

function isMongoReady() {
  return getMongoState() === 1;
}

function getMongoStateName() {
  switch (getMongoState()) {
    case 0:
      return "disconnected";
    case 1:
      return "connected";
    case 2:
      return "connecting";
    case 3:
      return "disconnecting";
    default:
      return "unknown";
  }
}

/**
 * Connect to MongoDB.
 *
 * IMPORTANT:
 * This function does NOT terminate the Node process if MongoDB is down.
 *
 * After the initial connection fails, the application remains alive and
 * can retry the connection.
 */
async function connectMongo() {
  if (isMongoReady()) {
    return db;
  }

  if (connectingPromise) {
    return connectingPromise;
  }

  console.log("[MongoDB] Connecting to MongoDB...");

  connectingPromise = mongoose
    .connect(MONGO_URI, mongooseOptions)
    .then(() => {
      console.log("[MongoDB] MongoDB connection established.");

      if (db.name) {
        console.log(`[MongoDB] Database: ${db.name}`);
      }

      if (db.host && db.port) {
        console.log(`[MongoDB] Host: ${db.host}:${db.port}`);
      }

      return db;
    })
    .catch((error) => {
      console.error(
        "[MongoDB] Connection attempt failed:",
        error?.message || error
      );

      throw error;
    })
    .finally(() => {
      connectingPromise = null;
    });

  return connectingPromise;
}

/**
 * Retry MongoDB connection in the background.
 *
 * This does NOT restart the backend.
 */
let reconnectTimer = null;
let reconnectAttempt = 0;

function scheduleReconnect() {
  if (isMongoReady()) {
    return;
  }

  if (reconnectTimer) {
    return;
  }

  reconnectAttempt += 1;

  const delay = Math.min(
    1000 * Math.pow(2, Math.min(reconnectAttempt - 1, 5)),
    30000
  );

  console.log(
    `[MongoDB] Scheduling reconnect attempt ${reconnectAttempt} in ${delay}ms...`
  );

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;

    if (isMongoReady()) {
      reconnectAttempt = 0;
      return;
    }

    try {
      await connectMongo();

      reconnectAttempt = 0;

      console.log(
        "\x1b[32m[MongoDB] Background reconnect successful.\x1b[0m"
      );

      if (typeof db.emit === "function") {
        db.emit("reconnected");
      }
    } catch (error) {
      console.error(
        "[MongoDB] Background reconnect failed:",
        error?.message || error
      );

      scheduleReconnect();
    }
  }, delay);

  if (reconnectTimer.unref) {
    reconnectTimer.unref();
  }
}

/* -------------------------------------------------------
 * MongoDB lifecycle events
 * ----------------------------------------------------- */

db.on("connecting", () => {
  console.log("[MongoDB] Connection event: connecting");
});

db.on("connected", () => {
  console.log("[MongoDB] Connection event: connected");
});

db.on("open", () => {
  console.log("[MongoDB] Connection event: open");
});

db.on("disconnected", () => {
  console.error(
    "\x1b[33m[MongoDB] MongoDB disconnected. Backend process will remain ONLINE.\x1b[0m"
  );

  scheduleReconnect();
});

db.on("reconnected", () => {
  reconnectAttempt = 0;

  console.log(
    "\x1b[32m[MongoDB] MongoDB reconnected successfully.\x1b[0m"
  );
});

db.on("error", (error) => {
  console.error(
    "[MongoDB] Connection error:",
    error?.message || error
  );

  /*
   * IMPORTANT:
   * Do not process.exit().
   *
   * MongoDB errors should not kill the HTTP/Socket/Redis/FFmpeg process.
   */
  if (!isMongoReady()) {
    scheduleReconnect();
  }
});

/**
 * Explicitly close MongoDB.
 *
 * This should only be called during an actual application shutdown,
 * not because MongoDB temporarily disappeared.
 */
async function closeMongo() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  if (mongoose.connection.readyState === 0) {
    return;
  }

  console.log("[MongoDB] Closing MongoDB connection...");

  try {
    await mongoose.connection.close(false);
    console.log("[MongoDB] Connection closed.");
  } catch (error) {
    console.error(
      "[MongoDB] Error while closing connection:",
      error?.message || error
    );
  }
}

/**
 * Wait for MongoDB to become ready.
 *
 * Useful during initial startup only.
 */
async function waitForMongo(options = {}) {
  const {
    retryDelay = 3000,
    maxAttempts = Infinity,
  } = options;

  let attempt = 0;

  while (!isMongoReady()) {
    attempt += 1;

    try {
      await connectMongo();

      if (isMongoReady()) {
        return db;
      }
    } catch (error) {
      console.error(
        `[MongoDB] Initial connection attempt ${attempt} failed:`,
        error?.message || error
      );

      if (attempt >= maxAttempts) {
        throw error;
      }

      console.log(
        `[MongoDB] Retrying initial connection in ${retryDelay}ms...`
      );

      await new Promise((resolve) => setTimeout(resolve, retryDelay));
    }
  }

  return db;
}

module.exports = db;

module.exports.connectMongo = connectMongo;
module.exports.waitForMongo = waitForMongo;
module.exports.closeMongo = closeMongo;
module.exports.isMongoReady = isMongoReady;
module.exports.getMongoState = getMongoState;
module.exports.getMongoStateName = getMongoStateName;
