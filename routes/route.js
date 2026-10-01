//express
const express = require("express");
const route = express.Router();

//admin index.js
const admin = require("./admin/route");

//client index.js
const client = require("./client/route");

route.use("/admin", admin);
route.use("/client", client);

// HLS Key Delivery Fallback (Supports root-level urls generated during previous HLS sessions)
const VideoController = require("../controllers/client/video.controller");
const checkAccessWithSecretKey = require("../checkAccess");
route.get("/video/key/:videoId", checkAccessWithSecretKey(), VideoController.getVideoKey);

// Short share routes
const ShareController = require("../controllers/client/share.controller");
route.get(["/join/:id?", "/join", "/j/:id?"], (req, res) => {
    req.params.type = 'join';
    req.params.id = req.params.id || req.query.ref || "";
    ShareController.shareContent(req, res);
});

route.get("/@:id", (req, res) => { req.params.type = 'profile_username'; ShareController.shareContent(req, res); });
route.get("/u/:id", (req, res) => { req.params.type = 'profile'; ShareController.shareContent(req, res); });
route.get("/v/:id", (req, res) => { req.params.type = 'video'; ShareController.shareContent(req, res); });
route.get("/p/:id", (req, res) => { req.params.type = 'post'; ShareController.shareContent(req, res); });
route.get("/reel/:id", (req, res) => { req.params.type = 'reel'; ShareController.shareContent(req, res); });
route.get("/l/:id", (req, res) => { req.params.type = 'playlist'; ShareController.shareContent(req, res); });
route.get("/playlist/:id", (req, res) => { req.params.type = 'playlist'; ShareController.shareContent(req, res); });

module.exports = route;
