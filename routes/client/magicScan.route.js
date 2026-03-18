const express = require("express");
const route = express.Router();

// validation
const checkAccessWithSecretKey = require("../../checkAccess");

// controller
const MagicScanController = require("../../controllers/client/magicScan.controller");

// discover users (get)
route.get("/discover", checkAccessWithSecretKey(), MagicScanController.discoverUsers);

// update onboarding profile (post)
route.post("/profile", checkAccessWithSecretKey(), MagicScanController.updateProfile);

module.exports = route;
