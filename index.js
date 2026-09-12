"use strict";

// ------------------------------------------------------------
// Environment
// ------------------------------------------------------------

require("dotenv").config({
  path: require("path").join(__dirname, ".env"),
});

console.log("[ENV] NODE_ENV:", process.env.NODE_ENV || "development");
console.log("[ENV] PORT:", process.env.PORT || 5000);
console.log(
  "[ENV] MongoDb_Connection_String:",
  process.env.MongoDb_Connection_String ? "LOADED" : "MISSING"
);

// ------------------------------------------------------------
// Express
// ------------------------------------------------------------

const express = require("express");
const app = express();

const cors = require("cors");
const logger = require("morgan");
const path = require("path");
const http = require("http");

// ------------------------------------------------------------
// CORS
// ------------------------------------------------------------

const allowedOrigins = [
  "https://realadmin.pamtok.com",
  "https://pamtok-2f72e.web.app",
  "https://pamtok.com",
  "https://www.pamtok.com",
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "key",
    "X-Requested-With",
  ],
};

app.use(cors(corsOptions));

app.options("*", cors(corsOptions));

// ------------------------------------------------------------
// Body parser
// ------------------------------------------------------------

app.use(
  express.json({
    limit: "10mb",

    verify: (req, res, buf) => {
      if (
        req.originalUrl &&
        req.originalUrl.includes("/snippe/webhook")
      ) {
        req.rawBody = buf.toString("utf8");
      }
    },
  })
);

// ------------------------------------------------------------
// HTTP logging
// ------------------------------------------------------------

app.use(logger("dev"));

// ------------------------------------------------------------
// MongoDB
// ------------------------------------------------------------

const {
  waitForMongo,
  closeMongo,
  isMongoReady,
  getMongoStateName,
} = require("./util/connection");

console.log(
  "[MongoDB] Connection configuration detected."
);

if (process.env.MongoDb_Connection_String) {
  console.log(
    "[MongoDB] Target:",
    process.env.MongoDb_Connection_String.replace(
      /:\/\/([^:]+):([^@]+)@/,
      "://$1:***@"
    )
  );
} else {
  console.error(
    "\x1b[31m[MongoDB] MongoDb_Connection_String is MISSING.\x1b[0m"
  );
}

// ------------------------------------------------------------
// MongoDB health middleware
//
// Does NOT block normal HTTP traffic.
//
// Routes that require MongoDB can explicitly use
// req.requireMongoDB().
// ------------------------------------------------------------

app.use((req, res, next) => {
  req.mongoReady = isMongoReady();

  req.requireMongoDB = () => {
    if (isMongoReady()) {
      return true;
    }

    if (!res.headersSent) {
      res.status(503).json({
        status: false,
        message: "Database temporarily unavailable. Please retry.",
        code: "DATABASE_UNAVAILABLE",
      });
    }

    return false;
  };

  next();
});

// ------------------------------------------------------------
// Models / settings
// ------------------------------------------------------------

const Setting = require("./models/setting.model");
const settingJson = require("./setting");

global.settingJSON = {};

/**
 * Settings initialization happens ONLY after MongoDB is ready.
 */
async function initializeSettings() {
  if (!isMongoReady()) {
    console.warn(
      "[Settings] MongoDB is not ready. Using local settings temporarily."
    );

    global.settingJSON = settingJson;
    return;
  }

  try {
    console.log("[Settings] Loading application settings...");

    const setting = await Setting.findOne()
      .sort({ createdAt: -1 })
      .lean();

    if (setting) {
      console.log("[Settings] Database settings loaded.");
      global.settingJSON = setting;
    } else {
      console.log(
        "[Settings] No database settings found. Using local settings."
      );

      global.settingJSON = settingJson;
    }
  } catch (error) {
    console.error(
      "[Settings] Failed to initialize settings:",
      error?.message || error
    );

    global.settingJSON = settingJson;
  }
}

// ------------------------------------------------------------
// Setting updater
// ------------------------------------------------------------

const updateSettingFile = require("./util/updateSettingFile");

global.updateSettingFile = updateSettingFile;

// ------------------------------------------------------------
// Routes
// ------------------------------------------------------------

const routes = require("./routes/route");

// ------------------------------------------------------------
// URL redirect middleware
// ------------------------------------------------------------

app.use((req, res, next) => {
  if (
    req.url.startsWith("/http://") ||
    req.url.startsWith("/https://")
  ) {
    const actualUrl = req.url.substring(1);

    console.log(
      `\x1b[33m[Redirect]\x1b[0m Mangled URL detected. Redirecting to: ${actualUrl}`
    );

    return res.redirect(actualUrl);
  }

  next();
});

// ------------------------------------------------------------
// Static files (Mounted BEFORE routes to ensure static assets are served instantly)
// ------------------------------------------------------------

app.use(
  "/.well-known",
  express.static(
    path.join(__dirname, "public/.well-known"),
    {
      setHeaders: function (res, filePath) {
        if (
          filePath.endsWith("apple-app-site-association")
        ) {
          res.setHeader(
            "Content-Type",
            "application/json"
          );
        }
      },
    }
  )
);

app.use(
  "/storage",
  express.static(path.join(__dirname, "storage")),
  express.static(path.join(__dirname, "public/storage"))
);

app.use(
  "/public",
  express.static(path.join(__dirname, "public"))
);

app.use(routes);

// ------------------------------------------------------------
// Client Web App static assets & SPA fallback
// ------------------------------------------------------------
const webAppDist = path.join(__dirname, "../web_app/dist");
if (require("fs").existsSync(webAppDist)) {
  app.use(express.static(webAppDist));
  app.get("*", (req, res, next) => {
    if (req.originalUrl.startsWith("/client") || req.originalUrl.startsWith("/admin") || req.originalUrl.startsWith("/storage")) {
      return next();
    }
    res.sendFile(path.join(webAppDist, "index.html"));
  });
}

// ------------------------------------------------------------
// HTTP error handler
// ------------------------------------------------------------

app.use((err, req, res, next) => {
  if (err instanceof URIError) {
    console.error("[URI Error]:", err.message);

    return res.status(400).json({
      status: false,
      message: "Invalid characters in URL parameter.",
    });
  }

  console.error("[HTTP Error]:", err);

  if (res.headersSent) {
    return next(err);
  }

  return res.status(500).json({
    status: false,
    message: "Internal server error.",
  });
});

// ------------------------------------------------------------
// HTTP server
// ------------------------------------------------------------

const server = http.createServer(app);

// ------------------------------------------------------------
// Socket.IO
// ------------------------------------------------------------

const { Server } = require("socket.io");

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST"],
  },

  transports: ["websocket", "polling"],
});

global.io = io;

// ------------------------------------------------------------
// Redis Socket.IO adapter
// ------------------------------------------------------------

let pubClient = null;
let subClient = null;

async function initializeRedisAdapter() {
  if (!process.env.REDIS_URL) {
    console.log(
      "[Redis] REDIS_URL not configured. Running without Redis adapter."
    );

    return;
  }

  console.log("[Redis] REDIS_URL detected.");

  try {
    const { createClient } = require("redis");
    const { createAdapter } = require("@socket.io/redis-adapter");

    pubClient = createClient({
      url: process.env.REDIS_URL,
    });

    subClient = pubClient.duplicate();

    pubClient.on("error", (err) => {
      console.error(
        "[Redis] Pub client error:",
        err?.message || err
      );
    });

    subClient.on("error", (err) => {
      console.error(
        "[Redis] Sub client error:",
        err?.message || err
      );
    });

    await Promise.all([
      pubClient.connect(),
      subClient.connect(),
    ]);

    io.adapter(
      createAdapter(pubClient, subClient)
    );

    console.log(
      "\x1b[32m[Redis]\x1b[0m Socket.IO Redis Adapter connected successfully for horizontal scaling."
    );
  } catch (error) {
    console.error(
      "[Redis] Failed to initialize Socket.IO adapter:",
      error?.message || error
    );

    /*
     * IMPORTANT:
     * Redis failure must NOT kill the backend.
     *
     * Socket.IO simply continues using the local adapter.
     */
  }
}

// ------------------------------------------------------------
// Socket module
// ------------------------------------------------------------

let socketInitialized = false;

function initializeSocket() {
  if (socketInitialized) {
    return;
  }

  require("./socket");
  // Lazy-load Agora Live Streaming & Live Battles socket handler
  const initLiveStreamSocket = require("./liveStreamSocket");
  initLiveStreamSocket(io);

  socketInitialized = true;

  console.log(
    "[Socket.IO] Socket module & LiveStreamSocket initialized."
  );
}

// ------------------------------------------------------------
// Database-dependent services
// ------------------------------------------------------------

let databaseServicesStarted = false;

async function startDatabaseServices() {
  if (databaseServicesStarted) {
    return;
  }

  if (!isMongoReady()) {
    console.warn(
      "[MongoDB] Cannot start database-dependent services because MongoDB is not ready."
    );

    return;
  }

  databaseServicesStarted = true;

  console.log(
    "[MongoDB] Starting database-dependent services..."
  );

  try {
    await require("./util/seedCategories")();

    console.log(
      "[MongoDB] Categories initialized."
    );
  } catch (error) {
    console.error(
      "[MongoDB] Categories initialization failed:",
      error?.message || error
    );
  }

  try {
    require("./util/cronJobs")();

    console.log(
      "[MongoDB] Cron jobs initialized."
    );
  } catch (error) {
    console.error(
      "[MongoDB] Cron jobs initialization failed:",
      error?.message || error
    );
  }
}

// ------------------------------------------------------------
// Application startup
// ------------------------------------------------------------

let shuttingDown = false;

async function startServer() {
  console.log("");
  console.log("============================================================");
  console.log(
    "[LuxeeNet Cloud Computing] Starting backend..."
  );
  console.log("============================================================");

  /*
   * IMPORTANT:
   *
   * Wait for MongoDB only during INITIAL startup.
   *
   * Once the server is online, MongoDB disconnections are handled
   * independently and do not shut down this process.
   */
  console.log(
    "[Startup] Waiting for MongoDB connection..."
  );

  try {
    await waitForMongo({
      retryDelay: 3000,
      maxAttempts: Infinity,
    });

    console.log(
      "\x1b[32m[Startup] MongoDB is READY.\x1b[0m"
    );
  } catch (error) {
    console.error(
      "[Startup] MongoDB initialization failed:",
      error?.message || error
    );

    /*
     * We intentionally do NOT process.exit().
     *
     * waitForMongo normally retries indefinitely.
     */
  }

  // Settings must load after MongoDB is available.
  await initializeSettings();

  // Start DB-dependent services.
  await startDatabaseServices();

  // Initialize Redis.
  await initializeRedisAdapter();

  // Initialize Socket.IO handlers.
  initializeSocket();

  const PORT = Number(process.env.PORT) || 5000;

  server.listen(PORT, () => {
    console.log("");
    console.log("============================================================");
    console.log(
      "[LuxeeNet Cloud Computing] Backend server ONLINE"
    );
    console.log(`[Server] Port: ${PORT}`);
    console.log(
      `[Server] Environment: ${
        process.env.NODE_ENV || "development"
      }`
    );
    console.log(
      `[Server] MongoDB: ${
        isMongoReady() ? "READY" : "NOT READY"
      }`
    );
    console.log("[Server] Socket.IO: READY");
    console.log("============================================================");
    console.log("");
  });
}

// ------------------------------------------------------------
// Graceful shutdown
// ------------------------------------------------------------

async function shutdown(signal) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  console.log(
    `\n[Shutdown] ${signal} received. Closing services...`
  );

  /*
   * IMPORTANT:
   * This function is ONLY for real application shutdown:
   *
   * SIGINT
   * SIGTERM
   *
   * A MongoDB disconnect must NEVER call this function.
   */

  try {
    if (io) {
      try {
        io.close();
        console.log("[Socket.IO] Closed.");
      } catch (error) {
        console.error(
          "[Socket.IO] Close error:",
          error?.message || error
        );
      }
    }

    await new Promise((resolve) => {
      if (!server.listening) {
        return resolve();
      }

      server.close(() => {
        console.log("[HTTP] Server closed.");
        resolve();
      });
    });

    if (pubClient) {
      try {
        await pubClient.quit();
      } catch (error) {
        console.error(
          "[Redis] Pub client close error:",
          error?.message || error
        );
      }
    }

    if (subClient) {
      try {
        await subClient.quit();
      } catch (error) {
        console.error(
          "[Redis] Sub client close error:",
          error?.message || error
        );
      }
    }

    await closeMongo();

    console.log(
      "[Shutdown] All services closed cleanly."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "[Shutdown] Error:",
      error?.message || error
    );

    process.exit(1);
  }
}

process.once("SIGINT", () => {
  shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  shutdown("SIGTERM");
});

// ------------------------------------------------------------
// Prevent unexpected promise rejection from silently killing
// application-level workflows.
//
// IMPORTANT:
// We log these, but do NOT blindly restart the process.
// ------------------------------------------------------------

process.on("unhandledRejection", (reason) => {
  console.error(
    "[Process] Unhandled Promise Rejection:",
    reason
  );
});

process.on("uncaughtException", (error) => {
  console.error(
    "[Process] Uncaught Exception:",
    error
  );

  /*
   * Do not automatically process.exit() here.
   *
   * We want MongoDB/network failures to remain isolated.
   *
   * Truly fatal native/runtime errors should still be investigated
   * rather than blindly restarting production workers.
   */
});

// ------------------------------------------------------------
// Start
// ------------------------------------------------------------

startServer().catch((error) => {
  console.error(
    "[Startup] Fatal startup error:",
    error
  );

  /*
   * Keep process alive where possible.
   *
   * PM2 should not be responsible for MongoDB reconnects.
   */
});