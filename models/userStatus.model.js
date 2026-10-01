const mongoose = require("mongoose");

const userStatusSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        type: { type: Number, default: 1 }, // 1.Text 2.Image 3.Video
        content: { type: String, default: "" }, // Background color or Image/Video URL
        thumbnail: { type: String, default: "" }, // Blurred thumbnail or video frame
        text: { type: String, default: "" }, // Caption or status text
        expiresAt: { type: Date, required: true }, // TTL 24h
        viewers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

userStatusSchema.index({ userId: 1 });
userStatusSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // MongoDB TTL index

module.exports = mongoose.model("UserStatus", userStatusSchema);
