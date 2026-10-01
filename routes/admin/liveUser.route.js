const express = require("express");
const route = express.Router();
const checkAccessWithSecretKey = require("../../checkAccess");

// Get active live streams
route.get("/getLiveUsers", checkAccessWithSecretKey(), (req, res) => {
    const LiveUserController = require("../../controllers/admin/liveUser.controller");
    return LiveUserController.getLiveUsers(req, res);
});

// End a live stream with reason
route.delete("/deleteLiveUser", checkAccessWithSecretKey(), (req, res) => {
    const LiveUserController = require("../../controllers/admin/liveUser.controller");
    return LiveUserController.deleteLiveUser(req, res);
});

module.exports = route;
