//express
const express = require("express");
const app = express();

//cors
const cors = require("cors");

app.use(cors());
app.use(express.json());

//logging middleware
const logger = require("morgan");
app.use(logger("dev"));

//path
const path = require("path");

//fs
const fs = require("fs");

//dotenv
require("dotenv").config({ path: ".env" });

//import model
const Setting = require("./models/setting.model");

//settingJson
const settingJson = require("./setting");

//Declare global variable
global.settingJSON = {};

//handle global.settingJSON when pm2 restart
async function initializeSettings() {
  try {
    const setting = await Setting.findOne().sort({ createdAt: -1 });
    if (setting) {
      console.log("In setting initialize Settings");
      global.settingJSON = setting;
    } else {
      global.settingJSON = settingJson;
    }
  } catch (error) {
    console.error("Failed to initialize settings:", error);
  }
}

module.exports = initializeSettings();

//Declare the function as a global variable to update the setting.js file
global.updateSettingFile = (settingData) => {
  const settingJSON = JSON.stringify(settingData, null, 2);
  fs.writeFileSync("setting.js", `module.exports = ${settingJSON};`, "utf8");

  global.settingJSON = settingData; // Update global variable
  console.log("Settings file updated.");
};

//connection.js
const db = require("./util/connection");

//route.js
const routes = require("./routes/route");

// URL Redirect Middleware (Fix for R2 404s due to frontend prepending API URL)
app.use((req, res, next) => {
  if (req.url.startsWith("/http://") || req.url.startsWith("/https://")) {
    const actualUrl = req.url.substring(1);
    console.log(`\x1b[33m[Redirect]\x1b[0m Mangled URL detected. Redirecting to: ${actualUrl}`);
    return res.redirect(actualUrl);
  }
  next();
});

app.use(routes);
// Add after app.use(routes);
app.use((err, req, res, next) => {
  if (err instanceof URIError) {
    console.error("URI Error:", err.message);
    return res.status(400).json({ status: false, message: "Invalid characters in URL parameter." });
  }
  next(err);
});

//socket io
const http = require("http");
const server = http.createServer(app);
global.io = require("socket.io")(server);

//socket.js
require("./socket");

//node-media-server
const nms = require("./nms");
nms.run();

app.use("/.well-known", express.static(path.join(__dirname, "public/.well-known"), {
  setHeaders: function (res, filePath) {
    if (filePath.endsWith("apple-app-site-association")) {
      res.setHeader("Content-Type", "application/json");
    }
  }
}));
app.use("/storage", express.static(path.join(__dirname, "storage")));

db.on("error", () => {
  console.log("Connection Error: ");
});

db.once("open", () => {
  console.log("Mongo: successfully connected to db");
  require("./util/seedCategories")(); // Run AI category seeding
  require("./util/cronJobs")(); // Start Reel Battle Cron Jobs
});

//set port and listen the request
server.listen(process?.env.PORT, () => {
  console.log("Hello World ! listening on " + process?.env?.PORT);
});
