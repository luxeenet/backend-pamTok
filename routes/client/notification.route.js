//express
const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");

//controller
const NotificationController = require("../../controllers/client/notification.controller");

// Get paginated notification list
route.get("/", checkAccessWithSecretKey(), NotificationController.notificationList);

// Get unread notification count
route.get("/unread-count", checkAccessWithSecretKey(), NotificationController.unreadCount);

// Mark a specific notification as read
route.patch("/:id/read", checkAccessWithSecretKey(), NotificationController.markAsRead);

// Mark all notifications as read
route.patch("/read-all", checkAccessWithSecretKey(), NotificationController.markAllAsRead);

// Delete a specific notification
route.delete("/:id", checkAccessWithSecretKey(), NotificationController.deleteNotification);

// Clear all notification history (Old method)
route.delete("/clearNotificationHistory", checkAccessWithSecretKey(), NotificationController.clearNotificationHistory);

module.exports = route;

