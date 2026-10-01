const express = require("express");
const route = express.Router();
const FeedbackController = require("../../controllers/client/feedback.controller");
const checkAccessWithSecretKey = require("../../checkAccess");

// Create feedback (Client)
route.post("/", checkAccessWithSecretKey(), FeedbackController.createFeedback);

module.exports = route;
