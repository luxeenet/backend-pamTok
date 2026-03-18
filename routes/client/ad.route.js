const express = require("express");
const router = express.Router();

const AdController = require("../../controllers/client/ad.controller");

// --- AdSense 2.0 API ---

// Create a new campaign (Verified users only)
router.post("/create", AdController.createCampaign);

// Get potential reach estimation for countries
router.get("/reach-estimation", AdController.getReachEstimation);

// Get real-time analytics for a specific campaign
router.get("/analytics", AdController.getCampaignAnalytics);

// Get all campaigns for the logged-in user (advertiser)
router.get("/my-campaigns", AdController.getMyCampaigns);

module.exports = router;
