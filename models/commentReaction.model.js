const mongoose = require("mongoose");

const commentReactionSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        commentId: { type: mongoose.Schema.Types.ObjectId, ref: "PostOrVideoComment", default: null },
        reactionType: {
            type: String,
            enum: ["like", "love", "haha", "wow", "sad", "angry"],
            default: "like",
        },
        postId: { type: mongoose.Schema.Types.ObjectId, ref: "Post", default: null },
        videoId: { type: mongoose.Schema.Types.ObjectId, ref: "Video", default: null },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

commentReactionSchema.index({ userId: 1, commentId: 1 }, { unique: true });
commentReactionSchema.index({ commentId: 1 });

module.exports = mongoose.model("CommentReaction", commentReactionSchema);
