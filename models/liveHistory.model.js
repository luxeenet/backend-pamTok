const mongoose = require("mongoose");

const liveHistory = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    totalGift: { type: Number, default: 0 }, //how many gift received during live [gift count]
    totalUser: { type: Number, default: 0 }, //how many user joined to view live [user count]
    totalLiveChat: { type: Number, default: 0 }, //how many liveChat passed in live [liveChat count]
    totalHearts: { type: Number, default: 0 }, // total likes received during live
    streamKey: { type: String, default: "" }, // unique key for custom streaming
    videoUrl: { type: String, default: "" }, // custom stream url (e.g., m3u8)
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    duration: { type: String, default: "00:00:00" },
    goalType: { type: String, default: "" }, // e.g., 'hearts', 'gifts'
    goalTarget: { type: Number, default: 0 },
    isSaved: { type: Boolean, default: false }, // if true, stream is not deleted on disconnect

    // Live Chat Specific Fields
    liveType: { type: Number, default: 0 }, // 0: Ordinary, 1: Live Chat
    speakerEntryCost: { type: Number, default: 0 },
    viewerEntryCost: { type: Number, default: 0 },
    maxSpeakers: { type: Number, default: 8 },
    speakers: { type: Array, default: [] }, // Store final speaker list or summary

    pinnedMessage: {
      messageId: { type: String, default: "" },
      text: { type: String, default: "" },
      userName: { type: String, default: "" },
      userImage: { type: String, default: "" },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

liveHistory.index({ createdAt: -1 });
liveHistory.index({ userId: 1 });

module.exports = mongoose.model("LiveHistory", liveHistory);
