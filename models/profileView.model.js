const mongoose = require("mongoose");

const profileViewSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // Visitor
        profileId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // Owner
        country: { type: String, default: "Unknown" }, // Country of the visitor
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

profileViewSchema.index({ profileId: 1 });
profileViewSchema.index({ createdAt: -1 });

module.exports = mongoose.model("ProfileView", profileViewSchema);
