const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");
const AdController = require("../../controllers/admin/ad.controller");

// Get all pending ad campaigns for review
route.get("/pending", checkAccessWithSecretKey(), AdController.getPendingCampaigns);

// Approve or Reject an ad campaign
route.patch("/update-status", checkAccessWithSecretKey(), AdController.updateCampaignStatus);

// Get all ad campaigns (with optional status filter)
route.get("/all", checkAccessWithSecretKey(), AdController.getAllCampaigns);

module.exports = route;
