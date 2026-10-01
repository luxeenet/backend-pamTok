"use strict";

const {
  isMongoReady,
  getMongoState,
  getMongoStateName,
} = require("./connection");

/**
 * Express middleware for routes that REQUIRE MongoDB.
 *
 * If MongoDB is unavailable, return immediately with 503.
 *
 * This prevents Mongoose from waiting/buffering for 10 seconds.
 */
function requireMongoDB(req, res, next) {
  if (isMongoReady()) {
    return next();
  }

  console.warn(
    `[MongoDB] Request rejected because database is ${getMongoStateName()}: ${req.method} ${req.originalUrl}`
  );

  return res.status(503).json({
    status: false,
    message: "Database temporarily unavailable. Please retry.",
    code: "DATABASE_UNAVAILABLE",
    databaseState: getMongoStateName(),
  });
}

function mongoHealth() {
  return {
    ready: isMongoReady(),
    state: getMongoState(),
    stateName: getMongoStateName(),
  };
}

module.exports = {
  requireMongoDB,
  mongoHealth,
};
