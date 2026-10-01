const mongoose = require("mongoose");

const chatTopicSchema = new mongoose.Schema(
  {
    senderUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    receiverUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    chatId: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", default: null },
    isAccepted: { type: Boolean, default: false },
    isDeletedBySender: { type: Boolean, default: false },
    isDeletedByReceiver: { type: Boolean, default: false },

    // --- MONETIZATION TRACKING ---
    isUnlockedBySender: { type: Boolean, default: false },
    isUnlockedByReceiver: { type: Boolean, default: false },
    unlockedUntilBySender: { type: Date, default: null },
    unlockedUntilByReceiver: { type: Date, default: null },
    senderMessageCount: { type: Number, default: 0 },
    receiverMessageCount: { type: Number, default: 0 },
    lastMessageTime: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

chatTopicSchema.index({ receiverUserId: 1 });
chatTopicSchema.index({ chatId: 1 });
chatTopicSchema.index({ createdAt: -1 });
chatTopicSchema.index({ senderUserId: 1, isAccepted: 1 });

module.exports = mongoose.model("ChatTopic", chatTopicSchema);
