const mongoose = require("mongoose");

const battleVoteSchema = new mongoose.Schema(
    {
        videoId: { type: mongoose.Schema.Types.ObjectId, ref: "Video", required: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        votedFor: { type: String, enum: ["creator", "challenger"], required: true },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

// Prevent double voting at the DB level
battleVoteSchema.index({ videoId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("BattleVote", battleVoteSchema);
