// Standard DB Connection for standalone NodeMediaServer process
require("./util/connection");
const nms = require("./nms");

console.log("\x1b[32m[MediaServer]\x1b[0m Starting standalone NodeMediaServer process on RTMP (1935) & HTTP (8000)...");
nms.run();
