const mongoose = require("mongoose");

const postViewSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        postId: { type: mongoose.Schema.Types.ObjectId, ref: "Post", default: null },
        uploaderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

postViewSchema.index({ userId: 1, postId: 1 }, { unique: true });
postViewSchema.index({ uploaderId: 1 });
postViewSchema.index({ createdAt: -1 });

module.exports = mongoose.model("PostView", postViewSchema);
