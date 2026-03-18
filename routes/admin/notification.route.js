const express = require("express");
const router = express.Router();
const checkAccessWithSecretKey = require("../../checkAccess");
const notificationController = require("../../controllers/admin/notification.controller");

router.post("/sendToAll", checkAccessWithSecretKey(), notificationController.sendToAll);

module.exports = router;
