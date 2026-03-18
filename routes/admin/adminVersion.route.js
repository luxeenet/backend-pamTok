const express = require("express");
const router = express.Router();
const checkAccessWithSecretKey = require("../../checkAccess");
const adminVersionController = require("../../controllers/admin/adminVersion.controller");

router.post("/addVersion", checkAccessWithSecretKey(), adminVersionController.addVersion);
router.get("/getVersions", checkAccessWithSecretKey(), adminVersionController.getVersions);

module.exports = router;
