const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // recipient
    title: { type: String, default: "" },
    body: { type: String, default: "" },
    type: {
      type: String,
      enum: ["CHAT", "FOLLOW", "LIKE", "COMMENT", "MENTION", "NEW_VIDEO", "GIFT", "CHAT_GIFT", "LOGINBONUS", "POSTCOMMENT", "POST_COMMENT", "POST_LIKE", "POST_MENTION", "POST_REACTION", "POST", "REJECTION", "ADMIN_NOTIFICATION", "REEL_BATTLE", "REEL_BATTLE_ACCEPTED", "VERIFICATION", "LIVE_INVITE", "LIVE_FEE", "LIVE_ENDED_ADMIN", "MILESTONE", "COIN_REQUEST", "REUSED_SOUND", "REACTION", "STORY_LIKE", "STORY_REPLY", "ALGORITHM"],
      default: "CHAT",
    },
    contentId: { type: String, default: "" },
    commentId: { type: mongoose.Schema.Types.ObjectId, ref: "PostOrVideoComment", default: null }, // Added: Specific comment being notified about
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // Added: Owner of the content (Video/Post)
    isRead: { type: Boolean, default: false },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    senderName: { type: String, default: "" },
    senderImage: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Performance: Compound index for fetching latest notifications for a user
notificationSchema.index({ userId: 1, createdAt: -1 });

// Auto-Expiry: Delete notifications older than 48 hours (172800 seconds)
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 172800 });

module.exports = mongoose.model("Notification", notificationSchema);

