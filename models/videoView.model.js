const mongoose = require("mongoose");

const videoViewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // The viewer
    uploaderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // The owner
    videoId: { type: mongoose.Schema.Types.ObjectId, ref: "Video", default: null },
    country: { type: String, default: "Unknown" }, // Country of the viewer

    // Advanced Analytics
    watchSeconds: { type: Number, default: 0 },
    isCompleted: { type: Boolean, default: false }, // Watched 100% of the video
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Indexes for high-speed scrolling performance
videoViewSchema.index({ userId: 1 });
videoViewSchema.index({ videoId: 1 });
videoViewSchema.index({ uploaderId: 1 });
videoViewSchema.index({ createdAt: -1 });

module.exports = mongoose.model("VideoView", videoViewSchema);