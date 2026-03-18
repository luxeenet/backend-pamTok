
const express = require("express");
const router = express.Router();
const versionController = require("../../controllers/client/version.controller");

router.post("/check", versionController.checkVersion);

module.exports = router;
