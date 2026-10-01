const fs = require('fs');
const content = `const User = require("./models/user.model");
const ChatTopic = require("./models/chatTopic.model");
const Chat = require("./models/chat.model");
const LiveUser = require("./models/liveUser.model");
const LiveView = require("./models/liveView.model");
const LiveHistory = require("./models/liveHistory.model");
const History = require("./models/history.model");
const FollowerFollowing = require("./models/followerFollowing.model");
const ChatRequestTopic = require("./models/chatRequestTopic.model");
const ChatRequest = require("./models/chatRequest.model");

//private key
const admin = require("./util/privateKey");
const { sendNotification } = require("./util/notificationHelper");

//moment
const moment = require("moment");

//mongoose
const mongoose = require("mongoose");

//generateHistoryUniqueId
const { generateHistoryUniqueId } = require("./util/generateHistoryUniqueId");

// io initialization from global
const io = global.io;

/**
 * Emit unread counts to a specific user via socket
 */
const emitBadgeCounts = async (userId) => {
  try {
    if (!userId || !io) return;

    const objUserId = new mongoose.Types.ObjectId(userId);

    const [unreadMessageRequestCount, chatTopics] = await Promise.all([
      ChatRequestTopic.countDocuments({ status: 1, receiverUserId: objUserId }),
      ChatTopic.find({
        $or: [
          { senderUserId: objUserId, isDeletedBySender: false },
          { receiverUserId: objUserId, isDeletedByReceiver: false },
        ],
        isAccepted: true,
      }),
    ]);

    const unreadChatCount = await Chat.countDocuments({
      chatTopicId: { $in: chatTopics.map((topic) => topic._id) },
      senderUserId: { $ne: objUserId },
      isRead: false,
    });

    const data = {
      totalUnreadMessages: unreadChatCount || 0,
      totalPendingRequests: unreadMessageRequestCount || 0,
    };

    io.in("globalRoom:" + userId.toString()).emit("badgeCount", data);
    console.log('[Socket] Badge counts emitted for user ' + userId + ':', data);
  } catch (error) {
    console.error("Error emitting badge counts:", error);
  }
};
global.emitBadgeCounts = emitBadgeCounts;

io.on("connection", async (socket) => {
  console.log("Socket Connection done Client ID: ", socket.id);

  const { globalRoom } = socket.handshake.query;
  const id = globalRoom && globalRoom.split(":")[1];

  if (id) {
    const formattedGlobalRoom = "globalRoom:" + id;
    socket.join(formattedGlobalRoom);
    console.log("socket joined room: ", formattedGlobalRoom);

    const user = await User.findById(id);
    if (user) {
      user.isOnline = true;
      await user.save();
    }
  }

  // --- TYPING INDICATORS ---
  socket.on("typing", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.receiverId) {
        io.in("globalRoom:" + parsedData.receiverId).emit("typing", {
          chatTopicId: parsedData.chatTopicId,
          senderId: parsedData.senderId
        });
      }
    } catch (err) { console.error("typing error:", err); }
  });

  socket.on("stopTyping", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.receiverId) {
        io.in("globalRoom:" + parsedData.receiverId).emit("stopTyping", {
          chatTopicId: parsedData.chatTopicId,
          senderId: parsedData.senderId
        });
      }
    } catch (err) { console.error("stopTyping error:", err); }
  });

  // --- MESSAGE EVENTS (Standardized) ---
  socket.on("message", async (data) => {
    try {
      console.log("data in message: ", data);
      const parseData = typeof data === "string" ? JSON.parse(data) : data;

      if (!parseData?.senderUserId || !parseData?.receiverUserId || !parseData?.chatTopicId) {
        console.error("[Socket] Invalid message data received:", parseData);
        return;
      }

      const messageType = Number(parseData.messageType) || 1;
      const isMedia = [2, 3, 4, 5, 6, 7, 8, 9, 10].includes(messageType);

      const [follow, chatTopic] = await Promise.all([
        FollowerFollowing.findOne({ fromUserId: parseData?.senderUserId, toUserId: parseData?.receiverUserId }),
        ChatTopic.findById(parseData?.chatTopicId)
          .populate("senderUserId", "_id name userName image fcmToken isBlock")
          .populate("receiverUserId", "_id name userName image fcmToken isBlock"),
      ]);

      if (!chatTopic) return;

      // Check if previously deleted by sender of this message
      const isTopicOwner = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString();
      const isTopicReceiver = chatTopic.receiverUserId._id.toString() === parseData.senderUserId.toString();
      const isDeletedBySenderOfMessage = (
        (isTopicOwner && chatTopic.isDeletedBySender) ||
        (isTopicReceiver && chatTopic.isDeletedByReceiver)
      );

      // Reset deletion flags for both users upon new activity
      chatTopic.isDeletedBySender = false;
      chatTopic.isDeletedByReceiver = false;

      const isSender = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString();
      const senderMessageCount = isSender ? chatTopic.senderMessageCount : chatTopic.receiverMessageCount;
      const isUnlocked = isSender ? chatTopic.isUnlockedBySender : chatTopic.isUnlockedByReceiver;
      const receiverUserForLimit = isSender ? chatTopic.receiverUserId : chatTopic.senderUserId;

      if (receiverUserForLimit.chatMessageLimit > 0 && !isUnlocked) {
        if (senderMessageCount >= receiverUserForLimit.chatMessageLimit) {
          console.log('[Socket] Chat Locked for user ' + parseData.senderUserId);
          return io.in("globalRoom:" + parseData.senderUserId).emit("chatLocked", {
            chatTopicId: chatTopic._id,
            unlockPrice: receiverUserForLimit.chatUnlockPrice,
            message: "Chat locked! You have reached the message limit.",
          });
        }
      }

      let chat;
      if (!isMedia) {
        chat = new Chat();
        chat.senderUserId = parseData?.senderUserId;
        chat.messageType = 1;
        chat.message = parseData?.message || "";
        chat.chatTopicId = chatTopic._id;
        chat.parentMessageId = parseData?.parentMessageId || null;
        chat.status = 1; // Sent
        chat.isRead = false;
        chat.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });

        if (isSender) { chatTopic.senderMessageCount += 1; } else { chatTopic.receiverMessageCount += 1; }
        chatTopic.chatId = chat._id;

        if (!follow && !chatTopic.isAccepted) {
          let chatRequestTopic = await ChatRequestTopic.findOne({
            $or: [
              { $and: [{ senderUserId: parseData?.senderUserId }, { receiverUserId: parseData?.receiverUserId }] },
              { $and: [{ senderUserId: parseData?.receiverUserId }, { receiverUserId: parseData?.senderUserId }] },
            ],
          });
          if (!chatRequestTopic) {
            chatRequestTopic = new ChatRequestTopic({ senderUserId: parseData?.senderUserId, receiverUserId: parseData?.receiverUserId });
          }
          const messageRequest = new ChatRequest({
            senderUserId: parseData?.senderUserId,
            messageType: chat.messageType,
            message: chat.message,
            chatRequestTopicId: chatRequestTopic._id,
            date: chat.date,
          });
          chatRequestTopic.chatRequestId = messageRequest._id;
          await Promise.all([chatRequestTopic.save(), messageRequest.save(), chatTopic.save(), chat.save()]);
        } else {
          chatTopic.isAccepted = true;
          await Promise.all([chat.save(), chatTopic.save()]);
        }
      } else {
        console.log('[Socket] Media message detected (Type ' + messageType + '). skipping save.');
        return;
      }

      const socketData = {
        data: {
          _id: chat._id,
          id: chat._id,
          chatTopicId: chatTopic._id,
          senderUserId: parseData.senderUserId,
          receiverUserId: parseData.receiverUserId,
          message: chat.message,
          messageType: chat.messageType,
          createdAt: chat.createdAt,
          date: chat.date,
          isRead: false,
          status: 1
        }
      };

      const receiverRoom = "globalRoom:" + chatTopic.receiverUserId._id.toString();
      if (!follow && !chatTopic.isAccepted) {
        io.in(receiverRoom).emit("messageRequest", socketData);
      } else {
        io.in(receiverRoom).emit("message", socketData);
      }

      io.in(receiverRoom).emit("refreshChatList");

      // Force a refresh for the sender's chat list if they resumed a deleted chat
      if (isDeletedBySenderOfMessage) {
        const senderRoom = "globalRoom:" + parseData.senderUserId.toString();
        io.in(senderRoom).emit("refreshChatList");
      }

      const receiverUser = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString() ? chatTopic.receiverUserId : chatTopic.senderUserId;
      const senderUser = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString() ? chatTopic.senderUserId : chatTopic.receiverUserId;

      if (receiverUser && !receiverUser.isBlock && receiverUser.fcmToken) {
        await sendNotification({
          userId: receiverUser._id,
          title: 'New Message from ' + senderUser.name,
          body: chat.message,
          type: "CHAT",
          contentId: senderUser._id,
          senderId: senderUser._id,
          senderName: senderUser.name,
          senderImage: senderUser.image,
          fcmToken: receiverUser.fcmToken,
        });
      }

      emitBadgeCounts(receiverUser._id);
    } catch (err) { console.error("Socket Message Error:", err); }
  });

  socket.on("messageDelivered", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const updated = await Chat.findByIdAndUpdate(parsedData.messageId, { $set: { status: 2 } }, { new: true });
      if (updated) {
        io.in("globalRoom:" + updated.senderUserId.toString()).emit("messageStatusUpdate", {
          messageId: updated._id,
          status: 2,
        });
      }
    } catch (err) { console.error("messageDelivered Error:", err); }
  });

  socket.on("messageRead", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const updated = await Chat.findByIdAndUpdate(parsedData.messageId, { $set: { status: 3, isRead: true } }, { new: true });
      if (updated) {
        io.in("globalRoom:" + updated.senderUserId.toString()).emit("messageStatusUpdate", {
          isBulk: false,
          messageId: updated._id,
          chatTopicId: updated.chatTopicId,
          status: 3,
        });
        const readerId = socket.handshake.query.globalRoom.split(":")[1];
        emitBadgeCounts(readerId);
      }
    } catch (error) { console.error("messageRead Error:", error); }
  });

  socket.on("reactMessage", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { chatTopicId, messageId, senderUserId, emoji } = parsedData;

      const chat = await Chat.findById(messageId);
      if (!chat) return;

      if (!chat.reactions) {
        chat.reactions = new Map();
      }

      if (emoji) {
        chat.reactions.set(senderUserId.toString(), emoji);
      } else {
        chat.reactions.delete(senderUserId.toString());
      }

      await chat.save();

      const topicRoom = "chatRoom:" + chatTopicId.toString();
      io.in(topicRoom).emit("reactMessage", {
        chatTopicId,
        messageId,
        reactions: Object.fromEntries(chat.reactions || new Map()),
      });
    } catch (err) {
      console.error("reactMessage Error:", err);
    }
  });

  socket.on("readAll", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { chatTopicId, userId } = parsedData;
      const topic = await ChatTopic.findById(chatTopicId);
      if (!topic) return;
      const otherUserId = topic.senderUserId.toString() === userId.toString() ? topic.receiverUserId : topic.senderUserId;
      await Chat.updateMany({ chatTopicId, senderUserId: otherUserId, status: { $ne: 3 } }, { $set: { status: 3, isRead: true } });
      io.in("globalRoom:" + otherUserId.toString()).emit("messageStatusUpdate", { chatTopicId, status: 3, isBulk: true });
      emitBadgeCounts(userId);
    } catch (err) { console.error("readAll Error:", err); }
  });

  socket.on("messageDelete", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const chat = await Chat.findById(parsedData.messageId).populate("chatTopicId");
      if (chat && chat.senderUserId.toString() === parsedData.userId) {
        chat.isDeletedEveryone = true;
        await chat.save();
        const receiverId = chat.chatTopicId.senderUserId.toString() === chat.senderUserId.toString() ? chat.chatTopicId.receiverUserId.toString() : chat.chatTopicId.senderUserId.toString();
        io.in("globalRoom:" + receiverId).emit("messageDelete", { messageId: chat._id });
        io.in("globalRoom:" + chat.senderUserId.toString()).emit("messageDelete", { messageId: chat._id });
      }
    } catch (err) { console.error("messageDelete Error:", err); }
  });

  socket.on("statusUpdate", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const followers = await FollowerFollowing.find({ toUserId: parsedData.userId }).distinct("fromUserId");
      followers.forEach(followerId => {
        io.in("globalRoom:" + followerId.toString()).emit("statusUpdate", { userId: parsedData.userId });
      });
    } catch (err) { console.error("statusUpdate Error:", err); }
  });

  socket.on("getBadgeCount", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.userId) { await emitBadgeCounts(parsedData.userId); }
    } catch (err) { console.error("getBadgeCount error:", err); }
  });

  // --- LIVE STREAMING EVENTS ---
  socket.on("join-live", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { liveHistoryId, role } = parsedData;
      const userId = socket.handshake.query.globalRoom.split(":")[1];

      socket.liveHistoryId = liveHistoryId;
      socket.liveRole = role;

      const [liveUser, followedSpeakers] = await Promise.all([
        LiveUser.findOne({ liveHistoryId }),
        userId ? FollowerFollowing.find({ fromUserId: userId }) : []
      ]);
      const followedSpeakerIds = followedSpeakers.map(f => f.toUserId.toString());

      if (liveUser) {
        const roomState = {
          liveType: liveUser.liveType,
          maxSpeakers: liveUser.maxSpeakers,
          speakerEntryCost: liveUser.speakerEntryCost,
          speakers: liveUser.speakers.map(s => ({
            userId: s.userId ? s.userId.toString() : "",
            name: s.name,
            image: s.image,
            socketId: s.socketId,
            isMicOn: !s.isMuted,
            isCamOn: !s.isCameraOff
          })),
          followedSpeakerIds,
          moderatorList: liveUser.moderators,
          videoUrl: (process.env.SRS_HLS_HOST || "http://localhost:8080") + "/live/" + liveHistoryId + ".m3u8"
        };
        socket.emit("liveRoomConnect", roomState);
      }

      const liveHistory = await LiveHistory.findById(liveHistoryId);
      if (liveHistory && liveHistory.pinnedMessage?.messageId) {
        socket.emit("pinnedMessage", JSON.stringify({ ...liveHistory.pinnedMessage.toObject(), liveHistoryId }));
      }

      if (role === "viewer") {
        if (liveUser.viewerEntryCost > 0) {
          const isPaid = liveUser.paidViewers?.some(id => id.toString() === userId.toString());
          if (!isPaid && liveUser.userId.toString() !== userId.toString()) {
            if (!parsedData.confirmPay) {
                return socket.emit("liveError", { message: "Entry fee required.", needsConfirm: true, amount: liveUser.viewerEntryCost });
            }
            const updateRes = await User.findOneAndUpdate({ _id: userId, coin: { $gte: liveUser.viewerEntryCost } }, { $inc: { coin: -liveUser.viewerEntryCost } });
            if (!updateRes) return socket.emit("liveError", { message: "Insufficient coins." });
            await User.findByIdAndUpdate(liveUser.userId, { $inc: { coin: liveUser.viewerEntryCost, receivedCoin: liveUser.viewerEntryCost } });
            await History.create({ userId, otherUserId: liveUser.userId, coin: liveUser.viewerEntryCost, type: 3, uniqueId: generateHistoryUniqueId(), date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }) });
            if (!liveUser.paidViewers) liveUser.paidViewers = [];
            liveUser.paidViewers.push(userId);
            await liveUser.save();
          }
        }
        socket.join(liveHistoryId);
        await LiveHistory.findByIdAndUpdate(liveHistoryId, { $inc: { totalUser: 1 } });
      } else if (role === "host") {
        socket.join(liveHistoryId);
      }
    } catch (err) { console.error("join-live error:", err); }
  });

  socket.on("liveChat", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const userId = socket.handshake.query.globalRoom.split(":")[1];
      const chatData = { ...parsedData, userId };
      io.in(parsedData.liveHistoryId).emit("liveChat", chatData);
      await LiveHistory.findByIdAndUpdate(parsedData.liveHistoryId, { $inc: { totalLiveChat: 1 } });
      await emitLiveStats(parsedData.liveHistoryId);
    } catch (err) { console.error("liveChat error:", err); }
  });

  socket.on("gift", async (data) => {
    try {
      const giftData = typeof data === "string" ? JSON.parse(data) : data;
      const { senderUserId, receiverUserId, coin, liveHistoryId } = giftData;
      const coinAmt = Math.abs(coin);
      const sender = await User.findById(senderUserId);
      if (sender.coin < coinAmt) return socket.emit("gift", "Insufficient coins.");

      const [uSender, uReceiver] = await Promise.all([
        User.findOneAndUpdate({ _id: senderUserId }, { $inc: { coin: -coinAmt } }, { new: true }),
        User.findOneAndUpdate({ _id: receiverUserId }, { $inc: { coin: coinAmt, receivedCoin: coinAmt, receivedGift: 1 } }, { new: true })
      ]);

      io.in(liveHistoryId).emit("gift", { giftData, senderUser: uSender, receiverUser: uReceiver });
      await Promise.all([
        History.create({ userId: senderUserId, otherUserId: receiverUserId, coin: coinAmt, type: 1, giftId: giftData.giftId, uniqueId: generateHistoryUniqueId(), date: new Date().toLocaleString() }),
        LiveHistory.findByIdAndUpdate(liveHistoryId, { $inc: { totalGift: 1 } })
      ]);
      await emitLiveStats(liveHistoryId);
    } catch (err) { console.error("gift error:", err); }
  });

  socket.on("liveHeart", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      io.in(parsedData.liveHistoryId).emit("liveHeart", data);
      await LiveHistory.findByIdAndUpdate(parsedData.liveHistoryId, { $inc: { totalHearts: 1 } });
      await emitLiveStats(parsedData.liveHistoryId);
    } catch (err) { console.error("liveHeart error:", err); }
  });

  socket.on("endLive", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      io.in(parsedData.liveHistoryId).emit("endLive", data);
      const user = await User.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (user && user.isLive) {
          const liveHistory = await LiveHistory.findById(parsedData.liveHistoryId);
          liveHistory.endTime = moment().format("HH:mm:ss");
          await Promise.all([
            liveHistory.save(),
            User.findByIdAndUpdate(user._id, { $set: { isLive: false, liveHistoryId: null }, $inc: { totalLiveViews: liveHistory.totalUser, totalLiveHearts: liveHistory.totalHearts } }),
            LiveUser.deleteOne({ userId: user._id }),
            LiveView.deleteMany({ liveHistoryId: liveHistory._id })
          ]);
      }
      io.socketsLeave(parsedData.liveHistoryId);
    } catch (err) { console.error("endLive error:", err); }
  });

  socket.on("disconnect", async (reason) => {
    console.log("socket disconnect", id, reason);
    if (id) {
      const sockets = await io.in("globalRoom:" + id).fetchSockets();
      if (sockets.length === 0) {
        await User.findByIdAndUpdate(id, { $set: { isOnline: false } });
      }
    }
  });
});

const emitLiveStats = async (liveHistoryId) => {
  try {
    const [liveHistory, liveViewCount] = await Promise.all([
      LiveHistory.findById(liveHistoryId),
      LiveView.countDocuments({ liveHistoryId })
    ]);
    if (liveHistory) {
      const stats = {
        liveHistoryId: liveHistoryId.toString(),
        views: liveViewCount,
        hearts: liveHistory.totalHearts || 0,
        comments: liveHistory.totalLiveChat || 0,
        gifts: liveHistory.totalGift || 0
      };
      io.in(liveHistoryId.toString()).emit("liveStats", stats);
    }
  } catch (error) { console.error("emitLiveStats error:", error); }
};`;
fs.writeFileSync('c:/Users/news/live/Shortie/Source Code/admin/backend/socket.js', content);
console.log('socket.js updated successfully');
