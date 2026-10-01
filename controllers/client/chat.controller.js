const Chat = require("../../models/chat.model");
const ChatTopic = require("../../models/chatTopic.model");
const User = require("../../models/user.model");
const FollowerFollowing = require("../../models/followerFollowing.model");
const ChatRequestTopic = require("../../models/chatRequestTopic.model");
const ChatRequest = require("../../models/chatRequest.model");
const History = require("../../models/history.model");
const Gift = require("../../models/gift.model");
const admin = require("../../util/privateKey");
const { deleteFiles } = require("../../util/deletefile");
const mongoose = require("mongoose");
const fs = require("fs");
const { generateHistoryUniqueId } = require("../../util/generateHistoryUniqueId");
const { sendNotification } = require("../../util/notificationHelper");
const { MESSAGE_TYPE, HISTORY_TYPE } = require("../../types/constant");

// Storage Service
const storageService = require("../../services/storage/StorageService");

// //send a message or create a message request ( image or audio )
// exports.createChat = async (req, res) => {
//   try {
//     if (!req.query.senderUserId || !req.query.receiverUserId || !req.query.messageType) {
//       if (req.files) deleteFiles(req.files);
//       return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
//     }

//     const messageType = Number(req.query.messageType);
//     const senderUserId = new mongoose.Types.ObjectId(req.query.senderUserId);
//     const receiverUserId = new mongoose.Types.ObjectId(req.query.receiverUserId);

//     let chatTopic;
//     const [follow, senderUser, receiverUser, foundChatTopic] = await Promise.all([
//       FollowerFollowing.findOne({ fromUserId: senderUserId, toUserId: receiverUserId }),
//       User.findById(senderUserId),
//       User.findById(receiverUserId),
//       ChatTopic.findOne({
//         $or: [{ $and: [{ senderUserId: senderUserId }, { receiverUserId: receiverUserId }] }, { $and: [{ senderUserId: receiverUserId }, { receiverUserId: senderUserId }] }],
//       }),
//     ]);

//     if (!senderUser) {
//       if (req.files) deleteFiles(req.files);
//       return res.status(200).json({ status: false, message: "SenderUser does not found." });
//     }

//     if (!receiverUser) {
//       if (req.files) deleteFiles(req.files);
//       return res.status(200).json({ status: false, message: "ReceiverUser dose not found." });
//     }

//     if (!follow && !foundChatTopic?.isAccepted) {
//       console.log("Users do not follow each other.");

//       let chatRequestTopic;
//       const foundChatRequestTopic = await ChatRequestTopic.findOne({
//         $or: [{ $and: [{ senderUserId: senderUserId }, { receiverUserId: receiverUserId }] }, { $and: [{ senderUserId: receiverUserId }, { receiverUserId: senderUserId }] }],
//       });

//       chatRequestTopic = foundChatRequestTopic;

//       if (!chatRequestTopic) {
//         chatRequestTopic = new ChatRequestTopic();

//         chatRequestTopic.senderUserId = senderUser._id;
//         chatRequestTopic.receiverUserId = receiverUser._id;
//         chatRequestTopic.status = 1;
//       }

//       const messageRequest = new ChatRequest();

//       messageRequest.senderUserId = senderUser._id;

//       if (messageType == 2) {
//         messageRequest.messageType = 2;
//         messageRequest.message = "📸 Image";
//         messageRequest.image = req.files ? req?.files?.image[0].path : "";
//       } else if (messageType == 3) {
//         messageRequest.messageType = 3;
//         messageRequest.message = "🎤 Audio";
//         messageRequest.audio = req.files ? req?.files?.audio[0].path : "";
//       } else {
//         if (req.files) deleteFiles(req.files);
//         return res.status(200).json({ status: false, message: "messageType must be passed valid." });
//       }

//       messageRequest.chatRequestTopicId = chatRequestTopic._id;
//       messageRequest.date = new Date().toLocaleString();

//       chatRequestTopic.chatRequestId = messageRequest._id;

//       chatTopic = foundChatTopic;

//       if (!chatTopic) {
//         chatTopic = new ChatTopic();

//         chatTopic.senderUserId = senderUser._id;
//         chatTopic.receiverUserId = receiverUser._id;
//         isAccepted = false;
//       }

//       const chat = new Chat();
//       chat.senderUserId = messageRequest.senderUserId;
//       chat.messageType = messageRequest.messageType;
//       chat.message = messageRequest.message;
//       chat.image = messageRequest.image;
//       chat.audio = messageRequest.audio;
//       chat.chatTopicId = chatTopic._id;
//       chat.date = new Date().toLocaleString();

//       chatTopic.chatId = chat._id;

//       await Promise.all([chatRequestTopic.save(), messageRequest.save(), chatTopic.save(), chat.save()]);

//       res.status(200).json({
//         status: true,
//         message: "Message request created successfully.",
//         chat: messageRequest,
//       });

//       if (!receiverUser.isBlock && receiverUser.fcmToken !== null) {
//         const adminPromise = await admin;

//         const payload = {
//           token: receiverUser.fcmToken,
//           notification: {
//             title: `New Message Request from ${senderUser.name}`,
//             body: `${senderUser.name} sent a message request.`,
//             image: senderUser.image,
//           },
//           data: {
//             type: "CHAT_REQUEST",
//           },
//         };

//         adminPromise
//           .messaging()
//           .send(payload)
//           .then((response) => {
//             console.log("Successfully sent notification with response: ", response);
//           })
//           .catch((error) => {
//             console.log("Error sending notification: ", error);
//           });
//       }
//     } else {
//       console.log("Users follow each other.");

//       chatTopic = foundChatTopic;

//       if (!chatTopic) {
//         chatTopic = new ChatTopic();

//         chatTopic.senderUserId = senderUser._id;
//         chatTopic.receiverUserId = receiverUser._id;
//       }

//       const chat = new Chat();

//       chat.senderUserId = senderUser._id;

//       if (messageType == 2) {
//         chat.messageType = 2;
//         chat.message = "📸 Image";
//         chat.image = req.files ? req?.files?.image[0].path : "";
//       } else if (messageType == 3) {
//         chat.messageType = 3;
//         chat.message = "🎤 Audio";
//         chat.audio = req.files ? req?.files?.audio[0].path : "";
//       } else {
//         if (req.files) deleteFiles(req.files);
//         return res.status(200).json({ status: false, message: "messageType must be passed valid." });
//       }

//       chat.chatTopicId = chatTopic._id;
//       chat.date = new Date().toLocaleString();

//       chatTopic.chatId = chat._id;
//       chatTopic.isAccepted = true;

//       await Promise.all([chat.save(), chatTopic.save()]);

//       res.status(200).json({
//         status: true,
//         message: "Message sent successfully.",
//         chat: chat,
//       });

//       if (!receiverUser.isBlock && receiverUser.fcmToken !== null) {
//         const adminPromise = await admin;

//         const payload = {
//           token: receiverUser.fcmToken,
//           notification: {
//             title: `🗨️ New Message from ${senderUser?.name}`,
//             body: `${senderUser.name} sent you a message 📩`,
//             image: senderUser.image,
//           },
//           data: {
//             type: "CHAT",
//           },
//         };

//         adminPromise
//           .messaging()
//           .send(payload)
//           .then((response) => {
//             console.log("Successfully sent with response: ", response);
//           })
//           .catch((error) => {
//             console.log("Error sending message:      ", error);
//           });
//       }
//     }
//   } catch (error) {
//     if (req.files) deleteFiles(req.files);
//     console.log(error);
//     return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
//   }
// };

// send a message or create a message request ( image or audio )
exports.createChat = async (req, res) => {
  try {
    if (!req.query.senderUserId || !req.query.receiverUserId || !req.query.messageType) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const messageType = Number(req.query.messageType);
    const senderUserId = new mongoose.Types.ObjectId(req.query.senderUserId);
    const receiverUserId = new mongoose.Types.ObjectId(req.query.receiverUserId);

    let chatTopic;
    const [follow, senderUser, receiverUser, foundChatTopic] = await Promise.all([
      FollowerFollowing.findOne({ fromUserId: senderUserId, toUserId: receiverUserId }),
      User.findById(senderUserId),
      User.findById(receiverUserId),
      ChatTopic.findOne({
        $or: [{ $and: [{ senderUserId: senderUserId }, { receiverUserId: receiverUserId }] }, { $and: [{ senderUserId: receiverUserId }, { receiverUserId: senderUserId }] }],
      }).sort({ createdAt: -1 }),
    ]);

    if (!senderUser) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "SenderUser does not found." });
    }

    if (!receiverUser) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "ReceiverUser dose not found." });
    }

    // --- IMPROVED RESUME & ACCEPTANCE LOGIC ---
    const isTopicOwner = foundChatTopic && foundChatTopic.senderUserId.toString() === senderUserId.toString();
    const isTopicReceiver = foundChatTopic && foundChatTopic.receiverUserId.toString() === senderUserId.toString();
    
    const isDeletedBySender = foundChatTopic && (
      (isTopicOwner && foundChatTopic.isDeletedBySender) ||
      (isTopicReceiver && foundChatTopic.isDeletedByReceiver)
    );

    const wasAccepted = foundChatTopic?.isAccepted || false;
    
    // Auto-accept if the receiver of the topic is now the sender (Replying to a request)
    let shouldBeAccepted = true;
    if (isTopicReceiver && !wasAccepted) {
      shouldBeAccepted = true;
      console.log("Receiver is replying. Auto-accepting chat.");
    }

    // --- CASE 1: Users do not follow each other AND chat is not accepted (MESSAGE REQUEST) ---
    // If it was ALREADY accepted, we stay in Case 2 (Direct Message) even if they don't follow.
    if (!shouldBeAccepted) {
      console.log("Treating as Message Request.");

      let chatRequestTopic;
      const foundChatRequestTopic = await ChatRequestTopic.findOne({
        $or: [{ $and: [{ senderUserId: senderUserId }, { receiverUserId: receiverUserId }] }, { $and: [{ senderUserId: receiverUserId }, { receiverUserId: senderUserId }] }],
      });

      chatRequestTopic = foundChatRequestTopic;

      if (!chatRequestTopic) {
        chatRequestTopic = new ChatRequestTopic();
        chatRequestTopic.senderUserId = senderUser._id;
        chatRequestTopic.receiverUserId = receiverUser._id;
        chatRequestTopic.status = 1;
      }

      const messageRequest = new ChatRequest();
      messageRequest.senderUserId = senderUser._id;

      if (messageType == 2 && req.files && req.files.image) {
        messageRequest.messageType = 2;
        messageRequest.message = req.files.image[0].originalname || "📸 Image";
        const uploadResult = await storageService.uploadFile(req.files.image[0], "chats/images");
        messageRequest.image = uploadResult.url;
      } else if (messageType == 3 && req.files && req.files.audio) {
        messageRequest.messageType = 3;
        messageRequest.message = req.files.audio[0].originalname || "🎤 Audio";
        const uploadResult = await storageService.uploadFile(req.files.audio[0], "chats/audios");
        messageRequest.audio = uploadResult.url;
      } else if (messageType == 1) { // TEXT REQUEST
        messageRequest.messageType = 1;
        messageRequest.message = req.body.message || "";
      } else {
        if (req.files) deleteFiles(req.files);
        return res.status(200).json({ status: false, message: "messageType must be passed valid or file missing." });
      }

      messageRequest.chatRequestTopicId = chatRequestTopic._id;
      messageRequest.date = new Date().toLocaleString();
      chatRequestTopic.chatRequestId = messageRequest._id;

      chatTopic = foundChatTopic;
      if (!chatTopic) {
        chatTopic = new ChatTopic();
        chatTopic.senderUserId = senderUser._id;
        chatTopic.receiverUserId = receiverUser._id;
        chatTopic.isAccepted = false;
      }

      // Reset deletion flags for both users upon new activity
      chatTopic.isDeletedBySender = false;
      chatTopic.isDeletedByReceiver = false;

      const chat = new Chat();
      chat.senderUserId = messageRequest.senderUserId;
      chat.messageType = messageRequest.messageType;
      chat.message = messageRequest.message;
      chat.image = messageRequest.image;
      chat.audio = messageRequest.audio;
      chat.chatTopicId = chatTopic._id;
      chat.parentMessageId = req.body.parentMessageId ? new mongoose.Types.ObjectId(req.body.parentMessageId) : null;
      chat.statusId = req.body.statusId ? new mongoose.Types.ObjectId(req.body.statusId) : null; // Story reply
      chat.date = new Date().toLocaleString();

      chatTopic.chatId = chat._id;
      chatTopic.lastMessageTime = new Date();

      await Promise.all([chatRequestTopic.save(), messageRequest.save(), chatTopic.save(), chat.save()]);

      // ✅ Notification for Request
      if (!receiverUser.isBlock && receiverUser.fcmToken && receiverUser.fcmToken !== "") {
        const { sendNotification } = require("../../util/notificationHelper");
        sendNotification({
          userId: receiverUser._id,
          title: `New Message Request from ${senderUser.name}`,
          body: chat.messageType == 1 ? chat.message : `${senderUser.name} sent a message request.`,
          type: "CHAT",
          contentId: senderUser._id.toString(),
          senderId: senderUser._id.toString(),
          senderName: senderUser.name,
          senderImage: senderUser.image || "",
          fcmToken: receiverUser.fcmToken,
        });
      }

      // ✅ Real-time Socket Emission for Request (Standardized)
      if (global.io) {
        const socketData = {
          data: {
            _id: chat._id,
            id: chat._id,
            chatTopicId: chatTopic._id,
            senderUserId: senderUser._id,
            receiverUserId: receiverUser._id,
            message: chat.message,
            messageType: chat.messageType,
            image: chat.image || null,
            audio: chat.audio || null,
            createdAt: chat.createdAt,
            date: chat.date,
            isRead: false,
            status: 1
          }
        };

        const topicRoom = "chatRoom:" + chatTopic._id.toString();
        global.io.in(topicRoom).emit("message", socketData);

        // Notify receiver's global room for inbox item update
        global.io.in("globalRoom:" + receiverUser._id.toString()).emit("messageRequest", socketData);

        // ✅ Notify both rooms to refresh list if they resumed a deleted chat
        if (isDeletedBySender || !foundChatTopic) {
          global.io.in("globalRoom:" + senderUser._id.toString()).emit("refreshChatList");
        }
        
        const isReceiverDeleted = foundChatTopic && (
          (isTopicOwner && foundChatTopic.isDeletedByReceiver) ||
          (isTopicReceiver && foundChatTopic.isDeletedBySender)
        );
        if (isReceiverDeleted) {
          global.io.in("globalRoom:" + receiverUser._id.toString()).emit("refreshChatList");
        }

        // ✅ Real-time Badge Count Update
        if (global.emitBadgeCounts) {
          global.emitBadgeCounts(receiverUser._id.toString());
        }
      }

      return res.status(200).json({
        status: true,
        message: "Message request created successfully.",
        chat: messageRequest,
      });

      // --- CASE 2: Users follow each other OR chat is already accepted (DIRECT MESSAGE) ---
    } else {
      console.log("Treating as Direct Message.");

      chatTopic = foundChatTopic;

      if (!chatTopic) {
        chatTopic = new ChatTopic({
          senderUserId: senderUser._id,
          receiverUserId: receiverUser._id,
          isAccepted: true,
        });
      }

      // Sync acceptance state
      chatTopic.isAccepted = true;

      // Reset deletion flags for both users upon new activity
      chatTopic.isDeletedBySender = false;
      chatTopic.isDeletedByReceiver = false;

      // --- MONETIZATION & LOCK CHECK ---
      const isSenderOfTopic = chatTopic.senderUserId.toString() === senderUser._id.toString();
      const senderMessageCount = isSenderOfTopic ? chatTopic.senderMessageCount : chatTopic.receiverMessageCount;

      // --- TIMED UNLOCK CHECK ---
      const unlockExpiration = isSenderOfTopic ? chatTopic.unlockedUntilBySender : chatTopic.unlockedUntilByReceiver;
      const isUnlocked = unlockExpiration ? new Date(unlockExpiration) > new Date() : false;
      // --------------------------


      // If receiver has a limit and sender hasn't unlocked
      if (receiverUser.chatMessageLimit > 0 && !isUnlocked) {
        if (senderMessageCount >= receiverUser.chatMessageLimit) {
          if (req.files) deleteFiles(req.files);

          // ✅ Real-time Chat Locked Event
          if (global.io) {
            global.io.in("globalRoom:" + senderUser._id.toString()).emit("chatLocked", {
              chatTopicId: chatTopic._id,
              price: receiverUser.chatUnlockPrice,
            });
          }

          return res.status(200).json({
            status: false,
            message: "Chat locked! You have reached the message limit.",
            isLocked: true,
            unlockPrice: receiverUser.chatUnlockPrice,
          });
        }
      }

      const chat = new Chat();
      chat.senderUserId = senderUser._id;

      if (messageType == 2 && req.files && req.files.image) {
        chat.messageType = 2;
        chat.message = req.files.image[0].originalname || "📸 Image";
        const uploadResult = await storageService.uploadFile(req.files.image[0], "chats/images");
        chat.image = uploadResult.url;
      } else if (messageType == 3 && req.files && req.files.audio) {
        chat.messageType = 3;
        chat.message = req.files.audio[0].originalname || "🎤 Audio";
        const uploadResult = await storageService.uploadFile(req.files.audio[0], "chats/audios");
        chat.audio = uploadResult.url;
      } else if (messageType == 8 && req.files && req.files.file) {
        chat.messageType = 8;
        chat.fileName = req.files.file[0].originalname;
        chat.fileSize = (req.files.file[0].size > 1048576) ? (req.files.file[0].size / 1048576).toFixed(2) + " MB" : (req.files.file[0].size / 1024).toFixed(2) + " KB";
        chat.message = chat.fileName;
        const uploadResult = await storageService.uploadFile(req.files.file[0], "chats/files");
        chat.file = uploadResult.url;
      } else if (messageType == 9 && req.files && req.files.document) {
        chat.messageType = 9;
        chat.fileName = req.files.document[0].originalname;
        chat.fileSize = (req.files.document[0].size > 1048576) ? (req.files.document[0].size / 1048576).toFixed(2) + " MB" : (req.files.document[0].size / 1024).toFixed(2) + " KB";
        chat.message = chat.fileName;
        const uploadResult = await storageService.uploadFile(req.files.document[0], "chats/documents");
        chat.file = uploadResult.url;
      } else if (messageType == 10 && req.files && req.files.video) {
        chat.messageType = 10;
        chat.fileName = req.files.video[0].originalname;
        chat.fileSize = (req.files.video[0].size > 1048576) ? (req.files.video[0].size / 1048576).toFixed(2) + " MB" : (req.files.video[0].size / 1024).toFixed(2) + " KB";
        chat.message = chat.fileName;
        const uploadResult = await storageService.uploadFile(req.files.video[0], "chats/videos");
        chat.file = uploadResult.url;
      } else if (messageType == 1) {
        chat.messageType = 1;
        chat.message = req.body.message || "";
      } else if (messageType == 6) { // STICKER
        chat.messageType = 6;
        chat.image = req.body.image || "";
        chat.message = req.body.message || "Sticker";
      } else if (messageType == 7) { // GIF
        chat.messageType = 7;
        chat.image = req.body.image || "";
        chat.message = req.body.message || "GIF";
      } else {
        if (req.files) deleteFiles(req.files);
        return res.status(200).json({ status: false, message: "messageType must be passed valid or file missing." });
      }

      chat.chatTopicId = chatTopic._id;
      chat.parentMessageId = req.body.parentMessageId ? new mongoose.Types.ObjectId(req.body.parentMessageId) : null;
      chat.statusId = req.body.statusId ? new mongoose.Types.ObjectId(req.body.statusId) : null; // Story reply
      chat.date = new Date().toLocaleString();
      chatTopic.chatId = chat._id;
      chatTopic.isAccepted = true;
      chatTopic.lastMessageTime = new Date();

      // Increment message count for sender
      if (isSenderOfTopic) {
        chatTopic.senderMessageCount += 1;
      } else {
        chatTopic.receiverMessageCount += 1;
      }

      await Promise.all([chat.save(), chatTopic.save()]);

      // ✅ Notification for Direct Message
      if (!receiverUser.isBlock && receiverUser.fcmToken && receiverUser.fcmToken !== "") {
        sendNotification({
          userId: receiverUser._id,
          title: `🗨️ New Message from ${senderUser?.name}`,
          body: chat.messageType == 1 ? chat.message : `${senderUser.name} sent you a ${messageType == 2 ? 'photo' : messageType == 3 ? 'voice message' : messageType == 8 ? 'file' : messageType == 9 ? 'document' : messageType == 10 ? 'video' : 'message'} 📩`,
          type: "CHAT",
          contentId: senderUser._id.toString(),
          senderId: senderUser._id.toString(),
          senderName: senderUser.name,
          senderImage: senderUser.image || "",
          fcmToken: receiverUser.fcmToken,
        });
      }

      // ✅ Real-time Socket Emission for Direct Message (Standardized)
      if (global.io) {
        const socketData = {
          data: {
            _id: chat._id,
            id: chat._id,
            chatTopicId: chatTopic._id,
            senderUserId: senderUser._id,
            receiverUserId: receiverUser._id,
            senderName: senderUser?.name,
            senderUserName: senderUser?.userName,
            senderImage: senderUser?.image,
            receiverName: receiverUser?.name,
            receiverUserName: receiverUser?.userName,
            receiverImage: receiverUser?.image,
            message: chat.message,
            messageType: chat.messageType,
            image: chat.image || null,
            audio: chat.audio || null,
            file: chat.file || null,
            fileName: chat.fileName || null,
            fileSize: chat.fileSize || null,
            statusId: chat.statusId || null,
            parentMessageId: chat.parentMessageId || null,
            createdAt: chat.createdAt,
            date: chat.date,
            isRead: false,
            status: 1
          }
        };

        const topicRoom = "chatRoom:" + chatTopic._id.toString();
        global.io.in(topicRoom).emit("message", socketData);

        // Notify receiver's global room for inbox list refresh
        global.io.in("globalRoom:" + receiverUser._id.toString()).emit("refreshChatList");

        // ✅ Notify sender's global room to refresh list if they resumed a deleted chat
        if (isDeletedBySender || !foundChatTopic) {
          global.io.in("globalRoom:" + senderUser._id.toString()).emit("refreshChatList");
        }
        
        const isReceiverDeleted = foundChatTopic && (
          (isTopicOwner && foundChatTopic.isDeletedByReceiver) ||
          (isTopicReceiver && foundChatTopic.isDeletedBySender)
        );
        if (isReceiverDeleted) {
          global.io.in("globalRoom:" + receiverUser._id.toString()).emit("refreshChatList");
        }

        // ✅ Real-time Badge Count Update
        if (global.emitBadgeCounts) {
          global.emitBadgeCounts(receiverUser._id.toString());
        }
      }

      return res.status(200).json({
        status: true,
        message: "Message sent successfully.",
        chat: chat,
      });
    }
  } catch (error) {
    if (req.files) deleteFiles(req.files);
    console.log("CreateChat Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
  }
};

//get old chat between the users
exports.getOldChat = async (req, res) => {
  try {
    if (!req.query.senderUserId || !req.query.receiverUserId) {
      return res.status(200).json({ status: false, message: "senderUserId and receiverUserId must be requried." });
    }

    const senderUserId = new mongoose.Types.ObjectId(req.query.senderUserId);
    const receiverUserId = new mongoose.Types.ObjectId(req.query.receiverUserId);

    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;

    let chatTopic;
    const [senderUser, receiverUser, foundChatTopic] = await Promise.all([
      User.findById(senderUserId),
      User.findById(receiverUserId),
      ChatTopic.findOne({
        $or: [{ $and: [{ senderUserId: senderUserId }, { receiverUserId: receiverUserId }] }, { $and: [{ senderUserId: receiverUserId }, { receiverUserId: senderUserId }] }],
      }).sort({ createdAt: -1 }),
    ]);

    chatTopic = foundChatTopic;

    if (!senderUser) {
      return res.status(200).json({ status: false, message: "SenderUser does not found." });
    }

    if (!receiverUser) {
      return res.status(200).json({ status: false, message: "ReceiverUser dose not found." });
    }

    if (!chatTopic) {
      chatTopic = new ChatTopic();

      chatTopic.senderUserId = senderUser._id;
      chatTopic.receiverUserId = receiverUser._id;
      chatTopic.isAccepted = true;
    } else {
      const isSender = chatTopic.senderUserId.toString() === senderUserId.toString();
      if (isSender) {
        chatTopic.isDeletedBySender = false;
      } else {
        chatTopic.isDeletedByReceiver = false;
      }
      chatTopic.isAccepted = true;
    }

    const savedChatTopic = await chatTopic.save();

    // REMOVED: Automatic isRead update to prevent premature blue ticks.
    // Frontend must now explicitly call /updateStatus or use socket 'readAll' event.

    // ✅ Real-time Badge Count Update for the reader
    if (global.emitBadgeCounts) {
      global.emitBadgeCounts(senderUserId.toString());
    }

    // ✅ Real-time Message Status Update (Bulk Read)
    if (global.io) {
      global.io.in("globalRoom:" + receiverUserId.toString()).emit("messageStatusUpdate", {
        isBulk: true,
        chatTopicId: chatTopic._id,
        status: 3
      });
    }

    // console.log("updatedIsRead  ", updatedIsRead);
    console.log("sinceId received: ", req.query.sinceId);

    const isTopicSender = chatTopic.senderUserId.toString() === senderUserId.toString();
    const query = {
      chatTopicId: chatTopic._id,
      ...(isTopicSender ? { isDeletedBySender: false } : { isDeletedByReceiver: false })
    };

    // --- SYNC / CATCH-UP LOGIC ---
    if (req.query.sinceId && mongoose.Types.ObjectId.isValid(req.query.sinceId)) {
      query._id = { $gt: new mongoose.Types.ObjectId(req.query.sinceId) };
    }

    const chat = await Chat.find(query)
      .populate("statusId", "content thumbnail type text")
      .populate("parentMessageId", "message messageType senderUserId image")
      .sort({ createdAt: req.query.sinceId ? 1 : -1 }) // Sort ASC for sync, DESC for normal history
      .skip(req.query.sinceId ? 0 : (start - 1) * limit) // No skip for sync
      .limit(limit)
      .lean();

    // If we were syncing, reverse back to keep chronological order if frontend expects it, 
    // or just let frontend handle it. Usually, DESC is better for infinite scroll.
    // If sinceId is used, we want oldest first (ASC) to append to the end of the list.

    // Monetization Metadata for Frontend
    const isSender = chatTopic.senderUserId.toString() === senderUserId.toString();
    const unlockExpiration = isSender ? chatTopic.unlockedUntilBySender : chatTopic.unlockedUntilByReceiver;

    const monetization = {
      isUnlocked: unlockExpiration ? new Date(unlockExpiration) > new Date() : false,
      unlockExpiration: unlockExpiration,
      ownMessageCount: isSender ? chatTopic.senderMessageCount : chatTopic.receiverMessageCount,
      otherUserChatUnlockPrice: receiverUser.chatUnlockPrice || 0,
      otherUserChatMessageLimit: receiverUser.chatMessageLimit || 0,
    };

    return res.status(200).json({
      status: true,
      message: "Retrive old chat between the users.",
      chatTopic: chatTopic._id,
      chat: chat,
      monetization: monetization
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// update message status (Delivered/Read)
exports.updateMessageStatus = async (req, res) => {
  try {
    const { chatId, status, userId } = req.body;
    if (!chatId || !status || !userId) {
      return res.status(200).json({ status: false, message: "chatId, status, and userId must be required." });
    }

    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(200).json({ status: false, message: "Chat not found." });
    }

    // Only update if current status is less than new status (e.g., don't go from Read back to Delivered)
    if (chat.status < status) {
      chat.status = status;
      if (status == 3) {
        chat.isRead = true;
      }
      await chat.save();

      // Notify the sender about status update
      if (global.io) {
        global.io.in("globalRoom:" + chat.senderUserId.toString()).emit("messageStatusUpdate", {
          chatId: chat._id,
          chatTopicId: chat.chatTopicId,
          status: status
        });
      }
    }

    return res.status(200).json({ status: true, message: "Status updated successfully." });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//delete a specific message
exports.deleteChat = async (req, res) => {
  try {
    const { chatId, userId } = req.query;
    if (!chatId || !userId) {
      return res.status(200).json({ status: false, message: "chatId and userId must be required." });
    }

    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(200).json({ status: false, message: "Chat not found." });
    }

    const userObjId = new mongoose.Types.ObjectId(userId);

    if (chat.senderUserId.toString() === userObjId.toString()) {
      const { deleteEveryone } = req.query;
      if (deleteEveryone === "true") {
        // Allow delete for everyone only if message is less than 5 minutes old
        const now = new Date();
        const diff = (now - chat.createdAt) / 1000 / 60; // difference in minutes
        if (diff < 5) {
          chat.isDeletedEveryone = true;
        } else {
          return res.status(200).json({ status: false, message: "You can only delete for everyone within 5 minutes." });
        }
      } else {
        chat.isDeletedBySender = true;
      }
    } else {
      chat.isDeletedByReceiver = true;
    }

    await chat.save();

    // ✅ Real-time Socket Emission for Deletion
    if (global.io) {
      if (chat.isDeletedEveryone) {
        const chatTopic = await ChatTopic.findById(chat.chatTopicId);
        const receiverId = chatTopic.senderUserId.toString() === chat.senderUserId.toString() ? chatTopic.receiverUserId : chatTopic.senderUserId;
        global.io.in("globalRoom:" + receiverId.toString()).emit("messageDeletedEveryone", { chatId: chat._id });
        global.io.in("globalRoom:" + chat.senderUserId.toString()).emit("messageDeletedEveryone", { chatId: chat._id });
      } else {
        global.io.in("globalRoom:" + userObjId.toString()).emit("messageDeleted", { chatId: chat._id });
      }
    }

    return res.status(200).json({ status: true, message: chat.isDeletedEveryone ? "Message deleted for everyone." : "Message deleted successfully for you." });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//delete an entire chat conversation (Topic)
exports.deleteChatTopic = async (req, res) => {
  try {
    const { chatTopicId, userId } = req.query;
    if (!chatTopicId || !userId) {
      return res.status(200).json({ status: false, message: "chatTopicId and userId must be required." });
    }

    const chatTopicObjId = new mongoose.Types.ObjectId(chatTopicId);
    const userObjId = new mongoose.Types.ObjectId(userId);

    const chatTopic = await ChatTopic.findById(chatTopicObjId);
    if (!chatTopic) {
      return res.status(200).json({ status: false, message: "Chat topic not found." });
    }

    const isSender = chatTopic.senderUserId.toString() === userObjId.toString();

    if (isSender) {
      chatTopic.isDeletedBySender = true;
    } else {
      chatTopic.isDeletedByReceiver = true;
    }

    // Skip resetting isAccepted to false to prevent showing message requests on resumption
    chatTopic.isAccepted = true;

    await chatTopic.save();

    // Mark all chats as deleted for this user
    if (isSender) {
      await Chat.updateMany({ chatTopicId: chatTopic._id }, { $set: { isDeletedBySender: true } });
    } else {
      await Chat.updateMany({ chatTopicId: chatTopic._id }, { $set: { isDeletedByReceiver: true } });
    }

    // ✅ Real-time Socket Emission for Deletion
    if (global.io) {
      global.io.in("globalRoom:" + userObjId.toString()).emit("chatDeleted", { chatTopicId: chatTopic._id });
    }

    // Cleanup ONLY messages and requests if both users deleted the topic.
    // CRITICAL: We NEVER delete the ChatTopic record itself to preserve monetization status (counts, unlock).
    if (chatTopic.isDeletedBySender && chatTopic.isDeletedByReceiver) {
      const chats = await Chat.find({ chatTopicId: chatTopic._id });
      for (const chat of chats) {
        if (chat.messageType == 2 && chat.image) {
          await storageService.deleteFile(chat.image);
        } else if (chat.messageType == 3 && chat.audio) {
          await storageService.deleteFile(chat.audio);
        }
      }
      await Promise.all([
        Chat.deleteMany({ chatTopicId: chatTopic._id }),
        ChatRequestTopic.deleteOne({ $or: [{ senderUserId: chatTopic.senderUserId, receiverUserId: chatTopic.receiverUserId }, { senderUserId: chatTopic.receiverUserId, receiverUserId: chatTopic.senderUserId }] }),
        ChatRequest.deleteMany({ $or: [{ senderUserId: chatTopic.senderUserId, receiverUserId: chatTopic.receiverUserId }, { senderUserId: chatTopic.receiverUserId, receiverUserId: chatTopic.senderUserId }] })
      ]);
    }

    return res.status(200).json({ status: true, message: "Chat conversation deleted successfully for you." });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//delete all chat conversations for a user
exports.deleteAllChatTopics = async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const userObjId = new mongoose.Types.ObjectId(userId);

    // Find all topics where the user is a participant
    const chatTopics = await ChatTopic.find({
      $or: [{ senderUserId: userObjId }, { receiverUserId: userObjId }]
    });

    if (chatTopics.length === 0) {
      return res.status(200).json({ status: true, message: "No chat conversations found to delete." });
    }

    const topicIds = chatTopics.map(topic => topic._id);

    // Update topics to mark as deleted for this user
    const updateTopicPromises = chatTopics.map(async (topic) => {
      if (topic.senderUserId.toString() === userObjId.toString()) {
        topic.isDeletedBySender = true;
      } else {
        topic.isDeletedByReceiver = true;
      }

      // If users do not follow each other, we reset isAccepted to false.
      const follow = await FollowerFollowing.findOne({
        $or: [
          { fromUserId: topic.senderUserId, toUserId: topic.receiverUserId },
          { fromUserId: topic.receiverUserId, toUserId: topic.senderUserId }
        ]
      });

      if (!follow) {
        topic.isAccepted = false;
      }

      return topic.save();
    });

    // Mark all messages in these topics as deleted for this user
    const updateChatPromises = [
      Chat.updateMany({ chatTopicId: { $in: topicIds }, senderUserId: userObjId }, { $set: { isDeletedBySender: true } }),
      Chat.updateMany({ chatTopicId: { $in: topicIds }, senderUserId: { $ne: userObjId } }, { $set: { isDeletedByReceiver: true } })
    ];

    await Promise.all([...updateTopicPromises, ...updateChatPromises]);

    // ✅ Real-time Socket Emission for "Delete All"
    if (global.io) {
      global.io.in("globalRoom:" + userObjId.toString()).emit("allChatsDeleted");
    }

    return res.status(200).json({ status: true, message: "All chat conversations deleted successfully." });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// get unread message count and pending message request count
exports.getBadgeCounts = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);

    const [unreadMessageRequestCount, chatTopics] = await Promise.all([
      ChatRequestTopic.countDocuments({ status: 1, receiverUserId: userId }),
      ChatTopic.find({
        $or: [
          { senderUserId: userId, isDeletedBySender: false },
          { receiverUserId: userId, isDeletedByReceiver: false },
        ],
        isAccepted: true,
      }),
    ]);

    const unreadChatCount = await Chat.countDocuments({
      chatTopicId: { $in: chatTopics.map((topic) => topic._id) },
      senderUserId: { $ne: userId },
      isRead: false,
    });

    return res.status(200).json({
      status: true,
      message: "Badge counts retrieved successfully.",
      totalUnreadMessages: unreadChatCount,
      totalPendingRequests: unreadMessageRequestCount,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// --- NEW CHAT MONETIZATION FEATURES ---

// send gift in chat
exports.sendGiftInChat = async (req, res) => {
  try {
    if (!req.body.senderUserId || !req.body.receiverUserId || !req.body.giftId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const senderUserId = new mongoose.Types.ObjectId(req.body.senderUserId);
    const receiverUserId = new mongoose.Types.ObjectId(req.body.receiverUserId);
    const giftId = new mongoose.Types.ObjectId(req.body.giftId);

    const [senderUser, receiverUser, gift] = await Promise.all([
      User.findById(senderUserId),
      User.findById(receiverUserId),
      Gift.findById(giftId),
    ]);

    if (!senderUser || !receiverUser || !gift) {
      return res.status(200).json({ status: false, message: "User or Gift not found." });
    }

    const coin = Number(gift.coin);
    if (senderUser.coin < coin) {
      return res.status(200).json({ status: false, message: "Insufficient coins to send this gift." });
    }

    // Deduct and increment coins
    senderUser.coin -= coin;
    receiverUser.coin += coin;
    receiverUser.receivedCoin += coin;
    receiverUser.receivedGift += 1;

    let chatTopic = await ChatTopic.findOne({
      $or: [{ senderUserId, receiverUserId }, { senderUserId: receiverUserId, receiverUserId: senderUserId }],
    }).sort({ createdAt: -1 });

    // Fresh start if previous chat was deleted by sender
    const isDeletedBySender = chatTopic && (
      (chatTopic.senderUserId.toString() === senderUserId.toString() && chatTopic.isDeletedBySender) ||
      (chatTopic.receiverUserId.toString() === senderUserId.toString() && chatTopic.isDeletedByReceiver)
    );

    if (!chatTopic) {
      chatTopic = new ChatTopic({ senderUserId, receiverUserId, isAccepted: true });
    }

    const chat = new Chat({
      chatTopicId: chatTopic._id,
      senderUserId: senderUser._id,
      messageType: MESSAGE_TYPE.GIFT,
      message: `🎁 Received a gift: ${gift.coin} coins`,
      image: gift.image,
      date: new Date().toLocaleString(),
    });

    chatTopic.chatId = chat._id;
    chatTopic.isAccepted = true;
    chatTopic.lastMessageTime = new Date();

    const uniqueId = generateHistoryUniqueId();
    const history = new History({
      userId: senderUser._id,
      otherUserId: receiverUser._id,
      coin: coin,
      type: HISTORY_TYPE.CHAT_GIFT,
      giftId: gift._id,
      uniqueId: uniqueId,
      date: new Date().toLocaleString(),
    });

    // Reset deletion flags for both users upon new activity
    chatTopic.isDeletedBySender = false;
    chatTopic.isDeletedByReceiver = false;

    await Promise.all([senderUser.save(), receiverUser.save(), chat.save(), chatTopic.save(), history.save()]);

    // Notification
    if (receiverUser.fcmToken && !receiverUser.isBlock) {
      sendNotification({
        userId: receiverUser._id,
        title: "New Gift in Chat! 🎁",
        body: `You received a gift from ${senderUser.name}`,
        type: "CHAT_GIFT",
        contentId: senderUser._id.toString(),
        senderId: senderUser._id.toString(),
        senderName: senderUser.name,
        senderImage: senderUser.image || "",
        image: gift.image || "",
        fcmToken: receiverUser.fcmToken,
      });
    }

    // ✅ Real-time Socket Emission for Gift
    if (global.io) {
      const socketData = {
        data: {
          _id: chat._id,
          id: chat._id,
          senderUserId: senderUser._id,
          receiverUserId: receiverUser._id,
          chatTopicId: chatTopic._id,
          messageType: chat.messageType,
          message: chat.message,
          image: chat.image,
          date: chat.date,
          createdAt: chat.createdAt,
          isRead: false,
          status: 1
        }
      };
      // FIX: Only emit to receiver to prevent duplicate on sender's UI
      global.io.in("globalRoom:" + receiverUser._id.toString()).emit("message", socketData);

      // ✅ NEW: Notify sender's global room to refresh list if they resumed a deleted chat
      if (isDeletedBySender || !chatTopic.createdAt) { // chatTopic.createdAt is null if it was just instantiated
        global.io.in("globalRoom:" + senderUser._id.toString()).emit("refreshChatList");
      }

      // ✅ Real-time Badge Count Update
      if (global.emitBadgeCounts) {
        global.emitBadgeCounts(receiverUser._id.toString());
      }
    }

    return res.status(200).json({ status: true, message: "Gift sent successfully.", chat });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// request coins in chat
exports.requestCoins = async (req, res) => {
  try {
    if (!req.body.senderUserId || !req.body.receiverUserId || !req.body.coin) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const senderUserId = new mongoose.Types.ObjectId(req.body.senderUserId);
    const receiverUserId = new mongoose.Types.ObjectId(req.body.receiverUserId);
    const coin = Number(req.body.coin);

    const [senderUser, receiverUser] = await Promise.all([
      User.findById(senderUserId),
      User.findById(receiverUserId),
    ]);

    if (!senderUser || !receiverUser) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    let chatTopic = await ChatTopic.findOne({
      $or: [{ senderUserId, receiverUserId }, { senderUserId: receiverUserId, receiverUserId: senderUserId }],
    }).sort({ createdAt: -1 });

    // Fresh start if previous chat was deleted by sender
    const isDeletedBySender = chatTopic && (
      (chatTopic.senderUserId.toString() === senderUserId.toString() && chatTopic.isDeletedBySender) ||
      (chatTopic.receiverUserId.toString() === senderUserId.toString() && chatTopic.isDeletedByReceiver)
    );

    if (!chatTopic) {
      chatTopic = new ChatTopic({ senderUserId, receiverUserId, isAccepted: true });
    }

    const chat = new Chat({
      chatTopicId: chatTopic._id,
      senderUserId: senderUser._id,
      messageType: MESSAGE_TYPE.COIN_REQUEST,
      message: `💰 Requested ${coin} coins`,
      date: new Date().toLocaleString(),
    });

    chatTopic.chatId = chat._id;
    chatTopic.isAccepted = true;
    chatTopic.lastMessageTime = new Date();

    // Reset deletion flags for both users upon new activity
    chatTopic.isDeletedBySender = false;
    chatTopic.isDeletedByReceiver = false;

    chat.coin = coin;

    await Promise.all([chat.save(), chatTopic.save()]);

    // Notification
    if (receiverUser.fcmToken && !receiverUser.isBlock) {
      sendNotification({
        userId: receiverUser._id,
        title: "Coin Request! 💰",
        body: `${senderUser.name} is requesting ${coin} coins from you.`,
        type: "COIN_REQUEST",
        contentId: senderUser._id.toString(),
        senderId: senderUser._id.toString(),
        senderName: senderUser.name,
        senderImage: senderUser.image || "",
        fcmToken: receiverUser.fcmToken,
      });
    }

    // ✅ Real-time Socket Emission for Coin Request
    if (global.io) {
      const socketData = {
        data: {
          _id: chat._id,
          id: chat._id,
          senderUserId: senderUser._id,
          receiverUserId: receiverUser._id,
          chatTopicId: chatTopic._id,
          messageType: chat.messageType,
          message: chat.message,
          date: chat.date,
          createdAt: chat.createdAt,
          isRead: false,
          status: 1
        }
      };
      // FIX: Only emit to receiver to prevent duplicate on sender's UI
      global.io.in("globalRoom:" + receiverUser._id.toString()).emit("message", socketData);

      // ✅ NEW: Notify sender's global room to refresh list if they resumed a deleted chat
      if (isDeletedBySender || !chatTopic.createdAt) {
        global.io.in("globalRoom:" + senderUser._id.toString()).emit("refreshChatList");
      }

      // ✅ Real-time Badge Count Update
      if (global.emitBadgeCounts) {
        global.emitBadgeCounts(receiverUser._id.toString());
      }
    }

    return res.status(200).json({ status: true, message: "Coin request sent successfully.", chat });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// unlock chat by paying coins
exports.unlockChat = async (req, res) => {
  try {
    if (!req.body.userId || !req.body.chatTopicId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.body.userId);
    const chatTopicId = new mongoose.Types.ObjectId(req.body.chatTopicId);

    const chatTopic = await ChatTopic.findById(chatTopicId);
    if (!chatTopic) {
      return res.status(200).json({ status: false, message: "Chat Topic not found." });
    }

    const isSender = chatTopic.senderUserId.toString() === userId.toString();
    const receiverUserId = isSender ? chatTopic.receiverUserId : chatTopic.senderUserId;

    const [senderUser, receiverUser] = await Promise.all([
      User.findById(userId),
      User.findById(receiverUserId),
    ]);

    if (!senderUser || !receiverUser) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    const coin = Number(receiverUser.chatUnlockPrice);
    if (senderUser.coin < coin) {
      return res.status(200).json({ status: false, message: "Insufficient coins to unlock this chat." });
    }

    // Deduct and increment coins
    senderUser.coin -= coin;
    receiverUser.coin += coin;
    receiverUser.receivedCoin += coin;

    // --- TIMED UNLOCK LOGIC ---
    const durationHours = receiverUser.chatUnlockDuration || 0;
    if (durationHours > 0) {
      const expirationDate = new Date();
      expirationDate.setHours(expirationDate.getHours() + durationHours);

      if (isSender) {
        chatTopic.unlockedUntilBySender = expirationDate;
      } else {
        chatTopic.unlockedUntilByReceiver = expirationDate;
      }
    } else {
      // Fallback: Set to a very distant future (Permanent)
      const infiniteDate = new Date("2099-12-31");
      if (isSender) {
        chatTopic.unlockedUntilBySender = infiniteDate;
      } else {
        chatTopic.unlockedUntilByReceiver = infiniteDate;
      }
    }
    // --------------------------


    // Reset deletion flags for both users upon new activity
    chatTopic.isDeletedBySender = false;
    chatTopic.isDeletedByReceiver = false;

    const uniqueId = generateHistoryUniqueId();
    const history = new History({
      userId: senderUser._id,
      otherUserId: receiverUser._id,
      coin: coin,
      type: HISTORY_TYPE.CHAT_UNLOCK,
      uniqueId: uniqueId,
      date: new Date().toLocaleString(),
    });

    const chat = new Chat({
      chatTopicId: chatTopic._id,
      senderUserId: senderUser._id,
      messageType: MESSAGE_TYPE.MESSAGE,
      message: `🔓 Chat unlocked with ${coin} coins!`,
      date: new Date().toLocaleString(),
    });
    chatTopic.chatId = chat._id;

    await Promise.all([senderUser.save(), receiverUser.save(), chatTopic.save(), history.save(), chat.save()]);

    // ✅ Real-time Socket Emission for Unlock
    if (global.io) {
      const socketData = {
        data: {
          _id: chat._id,
          id: chat._id,
          senderUserId: senderUser._id,
          receiverUserId: receiverUser._id,
          chatTopicId: chatTopic._id,
          messageType: chat.messageType,
          message: chat.message,
          date: chat.date,
          createdAt: chat.createdAt,
          isRead: false,
          status: 1
        }
      };
      // FIX: Only emit to receiver to prevent duplicate on sender's UI
      global.io.in("globalRoom:" + receiverUser._id.toString()).emit("message", socketData);

      // Special notification for UI Unlock
      global.io.in("globalRoom:" + receiverUser._id.toString()).emit("chatUnlocked", {
        chatTopicId: chatTopic._id,
        price: coin,
      });

      // Also notify sender if needed (optional, but requested for synchronization)
      global.io.in("globalRoom:" + senderUser._id.toString()).emit("chatUnlocked", {
        chatTopicId: chatTopic._id,
        price: coin,
      });

      // ✅ NEW: Notify sender to refresh list (Unlock always resumes if it was hidden)
      global.io.in("globalRoom:" + senderUser._id.toString()).emit("refreshChatList");

      // ✅ Real-time Badge Count Update
      if (global.emitBadgeCounts) {
        global.emitBadgeCounts(receiverUser._id.toString());
      }
    }

    return res.status(200).json({
      status: true,
      message: "Chat unlocked successfully.",
      chat,
      monetization: {
        isUnlocked: true,
        ownMessageCount: isSender ? chatTopic.senderMessageCount : chatTopic.receiverMessageCount,
      }
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// fulfill a coin request
exports.acceptCoinRequest = async (req, res) => {
  try {
    const { chatId, userId } = req.body;
    if (!chatId || !userId) {
      return res.status(200).json({ status: false, message: "chatId and userId must be required." });
    }

    const chatRequestRecord = await Chat.findById(chatId);
    if (!chatRequestRecord || chatRequestRecord.messageType !== MESSAGE_TYPE.COIN_REQUEST) {
      return res.status(200).json({ status: false, message: "Invalid coin request." });
    }

    const senderUserId = new mongoose.Types.ObjectId(userId); // The one fulfilling the request (spending coins)
    const receiverUserId = chatRequestRecord.senderUserId; // The one who requested coins (receiving coins)

    if (senderUserId.toString() === receiverUserId.toString()) {
      return res.status(200).json({ status: false, message: "You cannot fulfill your own request." });
    }

    const [senderUser, receiverUser] = await Promise.all([
      User.findById(senderUserId),
      User.findById(receiverUserId),
    ]);

    if (!senderUser || !receiverUser) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    const coinAmount = chatRequestRecord.coin;
    if (senderUser.coin < coinAmount) {
      return res.status(200).json({ status: false, message: "Your balance is not enough to fulfill this request." });
    }

    // Deduct and increment coins
    senderUser.coin -= coinAmount;
    receiverUser.coin += coinAmount;
    receiverUser.receivedCoin += coinAmount;

    const chatTopic = await ChatTopic.findById(chatRequestRecord.chatTopicId);
    if (!chatTopic) {
      return res.status(200).json({ status: false, message: "Chat Topic not found." });
    }

    // Create a fulfillment message
    const fulfillmentChat = new Chat({
      chatTopicId: chatTopic._id,
      senderUserId: senderUser._id,
      messageType: MESSAGE_TYPE.GIFT,
      message: `🎁 Fulfilled coin request: ${coinAmount} coins`,
      coin: coinAmount,
      date: new Date().toLocaleString(),
    });

    chatTopic.chatId = fulfillmentChat._id;
    chatTopic.isAccepted = true;

    const uniqueId = generateHistoryUniqueId();
    const history = new History({
      userId: senderUser._id,
      otherUserId: receiverUser._id,
      coin: coinAmount,
      type: HISTORY_TYPE.CHAT_GIFT, // Reusing CHAT_GIFT type for history
      uniqueId: uniqueId,
      date: new Date().toLocaleString(),
    });

    // Reset deletion flags
    chatTopic.isDeletedBySender = false;
    chatTopic.isDeletedByReceiver = false;

    await Promise.all([
      senderUser.save(),
      receiverUser.save(),
      fulfillmentChat.save(),
      chatTopic.save(),
      history.save()
    ]);

    // Notification for fulfillment
    if (receiverUser.fcmToken && !receiverUser.isBlock) {
      sendNotification({
        userId: receiverUser._id,
        title: "Coins Received! 💰",
        body: `${senderUser.name} sent you the ${coinAmount} coins you requested.`,
        type: "CHAT_GIFT",
        contentId: senderUser._id.toString(),
        senderId: senderUser._id.toString(),
        senderName: senderUser.name,
        senderImage: senderUser.image || "",
        fcmToken: receiverUser.fcmToken,
      });
    }

    // Real-time Socket Emission
    if (global.io) {
      const socketData = {
        data: {
          _id: fulfillmentChat._id,
          id: fulfillmentChat._id,
          senderUserId: senderUser._id,
          receiverUserId: receiverUser._id,
          chatTopicId: chatTopic._id,
          messageType: fulfillmentChat.messageType,
          message: fulfillmentChat.message,
          coin: fulfillmentChat.coin,
          date: fulfillmentChat.date,
          createdAt: fulfillmentChat.createdAt,
          isRead: false,
          status: 1
        }
      };
      global.io.in("globalRoom:" + receiverUser._id.toString()).emit("message", socketData);

      // ✅ NEW: Notify sender to refresh list (Fulfillment always resumes/updates list)
      global.io.in("globalRoom:" + senderUser._id.toString()).emit("refreshChatList");

      if (global.emitBadgeCounts) {
        global.emitBadgeCounts(receiverUser._id.toString());
      }
    }

    return res.status(200).json({
      status: true,
      message: "Coins sent successfully.",
      chat: fulfillmentChat,
      newBalance: senderUser.coin
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

