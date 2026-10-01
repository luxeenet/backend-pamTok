const express = require("express");
const route = express.Router();
const checkAccessWithSecretKey = require("../../checkAccess");
const userSessionController = require("../../controllers/client/userSession.controller");

route.post("/start", checkAccessWithSecretKey(), userSessionController.startSession);
route.post("/end", checkAccessWithSecretKey(), userSessionController.endSession);

module.exports = route;
