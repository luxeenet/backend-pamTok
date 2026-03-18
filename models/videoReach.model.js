const mongoose = require("mongoose");

const videoReachSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // User reached
        videoId: { type: mongoose.Schema.Types.ObjectId, ref: "Video", default: null }, // Video that reached
        uploaderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // Owner
        country: { type: String, default: "Unknown" }, // Country of user reached
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

videoReachSchema.index({ uploaderId: 1 });
videoReachSchema.index({ videoId: 1 });
videoReachSchema.index({ createdAt: -1 });

module.exports = mongoose.model("VideoReach", videoReachSchema);
