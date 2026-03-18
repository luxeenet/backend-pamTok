const express = require("express");
const router = express.Router();
const analyticsController = require("../../controllers/client/analytics.controller");

const checkAccess = require("../../checkAccess");

router.get("/overview", checkAccess(), analyticsController.getDashboardOverview);
router.get("/performance", checkAccess(), analyticsController.getPerformanceTrends);
router.get("/content", checkAccess(), analyticsController.getTopContent);
router.get("/geography", checkAccess(), analyticsController.getGeographyAnalytics);

module.exports = router;
