//express
const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");

//controller
const settingController = require("../../controllers/client/setting.controller");

//get setting data
route.get("/getSetting", checkAccessWithSecretKey(), settingController.getSetting);

//get dynamic TURN credentials (ICE servers)
route.get("/getIceServers", checkAccessWithSecretKey(), settingController.getIceServers);

module.exports = route;
