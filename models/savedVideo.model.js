const mongoose = require("mongoose");

const savedVideoSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        videoId: { type: mongoose.Schema.Types.ObjectId, ref: "Video", required: true },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

// Compound unique index to prevent duplicate saves by the same user for the same video
savedVideoSchema.index({ userId: 1, videoId: 1 }, { unique: true });
savedVideoSchema.index({ createdAt: -1 });

module.exports = mongoose.model("SavedVideo", savedVideoSchema);
