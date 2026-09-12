const Notification = require("../../models/notification.model");
const User = require("../../models/user.model");
const mongoose = require("mongoose");

// Get paginated notification list for the authenticated user
exports.notificationList = async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const [user, notifications, total] = await Promise.all([
      User.findById(userId),
      Notification.find({ userId: userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments({ userId: userId }),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    // Format for response
    const formattedNotifications = notifications.map((n) => ({
      id: n._id,
      title: n.title,
      body: n.body,
      type: n.type,
      contentId: n.contentId,
      commentId: n.commentId || null,
      ownerId: n.ownerId || null,
      isRead: n.isRead,
      senderId: n.senderId,
      senderName: n.senderName,
      senderImage: n.senderImage,
      time: n.createdAt,
    }));

    return res.status(200).json({
      status: true,
      message: "Notifications fetched successfully.",
      data: formattedNotifications,
      pagination: {
        total,
        page,
        limit,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

// Mark a specific notification as read
exports.markAsRead = async (req, res) => {
  try {
    const notificationId = req.params.id;
    if (!notificationId) {
      return res.status(200).json({ status: false, message: "notificationId is required." });
    }

    const notification = await Notification.findByIdAndUpdate(
      notificationId,
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(200).json({ status: false, message: "Notification not found." });
    }

    return res.status(200).json({
      status: true,
      message: "Notification marked as read successfully.",
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

// Mark all notifications for the current user as read
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    await Notification.updateMany({ userId: userId, isRead: false }, { isRead: true });

    return res.status(200).json({
      status: true,
      message: "All notifications marked as read successfully.",
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

// Delete a notification
exports.deleteNotification = async (req, res) => {
  try {
    const notificationId = req.params.id;
    if (!notificationId) {
      return res.status(200).json({ status: false, message: "notificationId is required." });
    }

    const notification = await Notification.findByIdAndDelete(notificationId);

    if (!notification) {
      return res.status(200).json({ status: false, message: "Notification not found." });
    }

    return res.status(200).json({
      status: true,
      message: "Notification deleted successfully.",
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

// Get unread notification count
exports.unreadCount = async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const count = await Notification.countDocuments({ userId: userId, isRead: false });

    return res.status(200).json({
      status: true,
      message: "Unread count fetched successfully.",
      unreadCount: count,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

// Clear all notification history (Old method, kept for compatibility if needed)
exports.clearNotificationHistory = async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    await Notification.deleteMany({ userId: userId });

    return res.status(200).json({
      status: true,
      message: "Notification history cleared successfully.",
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

