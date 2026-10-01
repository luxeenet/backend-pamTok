const express = require("express");
const router = express.Router();
const sduiController = require("../../controllers/client/sdui.controller");

router.get("/feed", sduiController.getFeed);
router.get("/screen/:screenId", sduiController.getScreen);
router.post("/action", sduiController.handleAction);

module.exports = router;
