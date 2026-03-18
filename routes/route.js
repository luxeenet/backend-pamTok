//express
const express = require("express");
const route = express.Router();

//admin index.js
const admin = require("./admin/route");

//client index.js
const client = require("./client/route");

route.use("/admin", admin);
route.use("/client", client);

// Short share routes
const ShareController = require("../controllers/client/share.controller");
route.get("/u/:id", (req, res) => { req.params.type = 'profile'; ShareController.shareContent(req, res); });
route.get("/v/:id", (req, res) => { req.params.type = 'video'; ShareController.shareContent(req, res); });
route.get("/p/:id", (req, res) => { req.params.type = 'post'; ShareController.shareContent(req, res); });

module.exports = route;
