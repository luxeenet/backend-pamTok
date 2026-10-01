const mongoose = require("mongoose");

const { MESSAGE_TYPE } = require("../types/constant");

const chatSchema = mongoose.Schema(
  {
    chatTopicId: { type: mongoose.Schema.Types.ObjectId, ref: "ChatTopic", default: null },
    senderUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    messageType: { type: Number, enum: MESSAGE_TYPE }, //1.message 2.image 3.audio
    message: { type: String, default: "" },
    image: { type: String, default: "" },
    audio: { type: String, default: "" },
    file: { type: String, default: "" },
    fileName: { type: String, default: "" },
    fileSize: { type: String, default: "" },

    isDeletedBySender: { type: Boolean, default: false },
    isDeletedByReceiver: { type: Boolean, default: false },
    isDeletedEveryone: { type: Boolean, default: false },

    parentMessageId: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", default: null },
    statusId: { type: mongoose.Schema.Types.ObjectId, ref: "UserStatus", default: null }, // Story reply
    status: { type: Number, default: 1 }, // 1.Sent 2.Delivered 3.Read
    isRead: { type: Boolean, default: false },
    isEdited: { type: Boolean, default: false },

    coin: { type: Number, default: 0 }, // For COIN_REQUEST and other coin-based messages

    reactions: { type: Map, of: String, default: {} },

    date: { type: String, default: "" },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

chatSchema.index({ createdAt: -1 });
chatSchema.index({ chatTopicId: 1 });
chatSchema.index({ senderUserId: 1 });

module.exports = mongoose.model("Chat", chatSchema);
