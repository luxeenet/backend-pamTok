const mongoose = require("mongoose");

const playlistSchema = new mongoose.Schema(
  {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    image: { type: String, default: "" }, // Cover image
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    coins: { type: Number, default: 0 }, // Price to unlock the whole playlist
    videoCount: { type: Number, default: 0 },
    isBanned: { type: Boolean, default: false },
    showInFeed: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

playlistSchema.index({ userId: 1 });
playlistSchema.index({ isBanned: 1, showInFeed: 1 });

module.exports = mongoose.model("Playlist", playlistSchema);
