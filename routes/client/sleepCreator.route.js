const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");
const SleepCreatorController = require("../../controllers/client/sleepCreator.controller");

// Toggle sleep creator
route.post("/toggle", checkAccessWithSecretKey(), SleepCreatorController.toggleSleepCreator);

// Get list of slept creators
route.get("/", checkAccessWithSecretKey(), SleepCreatorController.getSleptCreators);

module.exports = route;
