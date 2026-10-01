const mongoose = require("mongoose");

const liveUserSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    userName: { type: String, default: "" },
    image: { type: String, default: "" },
    isFake: { type: Boolean, default: false },
    view: { type: Number, default: 0 },
    videoUrl: { type: String, default: "" }, // Support for external stream link or NMS URL
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    liveHistoryId: { type: mongoose.Schema.Types.ObjectId, ref: "LiveHistory" },

    // Live Chat Specific Fields
    liveType: { type: Number, default: 0 }, // 0: Ordinary, 1: Live Chat
    maxSpeakers: { type: Number, default: 8 },
    speakers: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        socketId: { type: String },
        name: { type: String },
        image: { type: String },
        isMuted: { type: Boolean, default: false },
        isMutedByModerator: { type: Boolean, default: false },
        isCameraOff: { type: Boolean, default: false },
        isPaid: { type: Boolean, default: false },
      },
    ],
    moderators: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    mutedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", default: [] }],

    speakerEntryCost: { type: Number, default: 0 },
    viewerEntryCost: { type: Number, default: 0 },
    paidViewers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", default: [] }],
    goals: {
      type: { type: String, default: "" },
      target: { type: Number, default: 0 },
      current: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

liveUserSchema.index({ userId: 1 });
liveUserSchema.index({ liveHistoryId: 1 });
liveUserSchema.index({ createdAt: -1 });

module.exports = mongoose.model("LiveUser", liveUserSchema);
