const express = require("express");
const route = express.Router();
const FeedbackController = require("../../controllers/admin/feedback.controller");
const AdminMiddleware = require("../../middleware/admin.middleware");

// Admin feedback management
route.get("/get", AdminMiddleware, FeedbackController.getFeedbacks);
route.put("/status/:id", AdminMiddleware, FeedbackController.updateStatus);
route.delete("/delete/:id", AdminMiddleware, FeedbackController.deleteFeedback);

module.exports = route;
