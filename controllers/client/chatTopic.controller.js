const ChatTopic = require("../../models/chatTopic.model");
const User = require("../../models/user.model");
const ChatRequestTopic = require("../../models/chatRequestTopic.model");
const Chat = require("../../models/chat.model");
const dayjs = require("dayjs");
const mongoose = require("mongoose");

// get thumb list of chat between the users
exports.getChatList = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "UserId must be required." });
    }

    let now = dayjs();
    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;

    const sharedAggregationPipeline = [
      {
        $lookup: {
          from: "users",
          let: { senderUserId: "$senderUserId", receiverUserId: "$receiverUserId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $cond: {
                    if: { $eq: ["$$senderUserId", userId] },
                    then: { $eq: ["$$receiverUserId", "$_id"] },
                    else: { $eq: ["$$senderUserId", "$_id"] },
                  },
                },
              },
            },
          ],
          as: "user",
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "chats",
          let: { topicId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$chatTopicId", "$$topicId"] },
                    {
                      $or: [
                        { $and: [{ $eq: ["$senderUserId", userId] }, { $eq: ["$isDeletedBySender", false] }] },
                        { $and: [{ $ne: ["$senderUserId", userId] }, { $eq: ["$isDeletedByReceiver", false] }] }
                      ]
                    }
                  ],
                },
              },
            },
            { $sort: { createdAt: -1 } },
            { $limit: 1 },
          ],
          as: "lastMessage",
        },
      },
      { $unwind: { path: "$lastMessage", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "chats",
          let: { topicId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$chatTopicId", "$$topicId"] },
                    { $ne: ["$senderUserId", userId] },
                    { $eq: ["$isRead", false] }
                  ]
                }
              }
            },
            { $count: "count" }
          ],
          as: "unread",
        },
      },
      { $unwind: { path: "$unread", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          name: "$user.name",
          userName: "$user.userName",
          image: "$user.image",
          isOnline: "$user.isOnline",
          isVerified: "$user.isVerified",
          isFake: "$user.isFake",
          userId: "$user._id",
          chatTopicId: { $ifNull: ["$lastMessage.chatTopicId", "$_id"] },
          senderUserId: "$lastMessage.senderUserId",
          lastChatMessageTime: "$lastMessageTime",
          message: {
            $cond: {
              if: { $eq: ["$lastMessage.messageType", 2] },
              then: "📸 Image",
              else: {
                $cond: {
                  if: { $eq: ["$lastMessage.messageType", 3] },
                  then: "🎤 Voice Message",
                  else: {
                    $cond: {
                      if: { $eq: ["$lastMessage.messageType", 4] },
                      then: "🎁 Gift",
                      else: {
                        $cond: {
                          if: { $eq: ["$lastMessage.messageType", 5] },
                          then: "🪙 Coin Request",
                          else: {
                            $cond: {
                              if: { $eq: ["$lastMessage.messageType", 6] },
                              then: "Sticker",
                              else: {
                                $cond: {
                                  if: { $eq: ["$lastMessage.messageType", 7] },
                                  then: "GIF",
                                  else: {
                                    $cond: {
                                      if: { $eq: ["$lastMessage.messageType", 8] },
                                      then: "📁 File",
                                      else: {
                                        $cond: {
                                          if: { $eq: ["$lastMessage.messageType", 9] },
                                          then: "📄 Document",
                                          else: {
                                            $cond: {
                                              if: { $eq: ["$lastMessage.messageType", 10] },
                                              then: "🎥 Video",
                                              else: { $ifNull: ["$lastMessage.message", ""] }
                                            }
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          unreadCount: { $ifNull: ["$unread.count", 0] },
          isAccepted: 1,
          isUnlockedBySender: { $cond: { if: { $gt: ["$unlockedUntilBySender", now.toDate()] }, then: true, else: false } },
          isUnlockedByReceiver: { $cond: { if: { $gt: ["$unlockedUntilByReceiver", now.toDate()] }, then: true, else: false } },
          senderMessageCount: { $ifNull: ["$senderMessageCount", 0] },
          receiverMessageCount: { $ifNull: ["$receiverMessageCount", 0] },
          otherUserChatUnlockPrice: { $ifNull: ["$user.chatUnlockPrice", 0] },
          otherUserChatMessageLimit: { $ifNull: ["$user.chatMessageLimit", 0] },
          time: "$lastMessageTime",
        },
      },
      { $sort: { lastChatMessageTime: -1 } },
      { $skip: (start - 1) * limit },
      { $limit: limit },
    ];

    const matchQuery = {
      $or: [
        { $and: [{ senderUserId: userId }, { isDeletedBySender: false }] },
        { $and: [{ receiverUserId: userId }, { isAccepted: true }, { isDeletedByReceiver: false }] },
      ],
    };

    if (req.query.sinceTimestamp) {
      matchQuery.lastMessageTime = { $gt: new Date(req.query.sinceTimestamp) };
    }

    if (global.settingJSON?.isFakeData) {
      const [user, pendingCount, chatList, fakeUserChatList] = await Promise.all([
        User.findById(userId),
        ChatRequestTopic.countDocuments({ status: 1, receiverUserId: userId }),
        ChatTopic.aggregate([{ $match: matchQuery }, ...sharedAggregationPipeline]),
        User.aggregate([
          { $match: { isFake: true } },
          { $sample: { size: limit } },
          {
            $project: {
              _id: 1, name: 1, userName: 1, image: 1, isOnline: 1, isVerified: 1, userId: 1, isFake: 1,
              chatTopicId: "", senderUserId: "", message: "...", time: "$createdAt", unreadCount: 0, isAccepted: true
            }
          }
        ]),
      ]);

      if (!user) return res.status(200).json({ status: false, message: "User not found." });
      if (user.isBlock) return res.status(200).json({ status: false, message: "Blocked by admin." });

      const combinedData = [...chatList, ...fakeUserChatList];
      return res.status(200).json({ status: true, message: "Success", pendingCount: pendingCount || 0, data: combinedData.slice(0, limit) });
    } else {
      const [user, pendingCount, chatList] = await Promise.all([
        User.findById(userId),
        ChatRequestTopic.countDocuments({ status: 1, receiverUserId: userId }),
        ChatTopic.aggregate([{ $match: matchQuery }, ...sharedAggregationPipeline]),
      ]);

      if (!user) return res.status(200).json({ status: false, message: "User not found." });
      if (user.isBlock) return res.status(200).json({ status: false, message: "Blocked by admin." });

      return res.status(200).json({ status: true, message: "Success", pendingCount: pendingCount || 0, data: chatList });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// search the users with chat has been done
exports.chatWithUserSearch = async (req, res) => {
  try {
    const rawUserId = req.query.userId || req.body?.userId;
    const rawSearchString = req.query.searchString || req.body?.searchString;

    if (!rawUserId || !rawSearchString) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(rawUserId);
    const searchString = String(rawSearchString).trim();
    const start = (req.query.start || req.body?.start) ? parseInt(req.query.start || req.body?.start) : 1;
    const limit = (req.query.limit || req.body?.limit) ? parseInt(req.query.limit || req.body?.limit) : 20;
    const skip = (start - 1) * limit;

    const [user, matchedUsers] = await Promise.all([
      User.findOne({ _id: userId }),
      User.find({
        _id: { $ne: userId },
        isBlock: false,
        $or: [
          { name: { $regex: searchString, $options: "i" } },
          { userName: { $regex: searchString, $options: "i" } }
        ],
      }).lean(),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    const existingChatTopics = [];
    const nonChatUsers = [];

    await Promise.all(
      matchedUsers.map(async (targetUser) => {
        const chatTopic = await ChatTopic.findOne({
          $and: [
            { $or: [{ senderUserId: targetUser._id, receiverUserId: userId }, { senderUserId: userId, receiverUserId: targetUser._id }] },
            {
              $or: [
                { senderUserId: userId, isDeletedBySender: false },
                { receiverUserId: userId, isDeletedByReceiver: false }
              ]
            }
          ]
        }).populate("chatId").lean();

        if (chatTopic) {
          const isSender = chatTopic.senderUserId.toString() === userId.toString();
          const unreadCount = isSender ? chatTopic.senderUnreadCount || 0 : chatTopic.receiverUnreadCount || 0;
          const lastMessage = chatTopic.chatId ? (chatTopic.chatId.message || (chatTopic.chatId.image ? "📷 Photo" : (chatTopic.chatId.video ? "🎥 Video" : (chatTopic.chatId.audio ? "🎵 Audio" : "")))) : "";

          existingChatTopics.push({
            _id: targetUser._id,
            userId: targetUser._id,
            name: targetUser.name,
            userName: targetUser.userName,
            image: targetUser.image,
            isVerified: targetUser.isVerified || false,
            isFake: targetUser.isFake || false,
            isOnline: targetUser.isOnline || false,
            chatTopicId: chatTopic._id,
            lastMessage: lastMessage,
            time: chatTopic.lastMessageTime ? chatTopic.lastMessageTime : "",
            unreadCount: unreadCount,
            isAccepted: chatTopic.isAccepted !== false,
            lastMessageTime: chatTopic.lastMessageTime || chatTopic.updatedAt,
            otherUserChatUnlockPrice: targetUser.chatUnlockPrice || 0,
            otherUserChatMessageLimit: targetUser.chatMessageLimit || 0,
          });
        } else {
          nonChatUsers.push({
            _id: targetUser._id,
            userId: targetUser._id,
            name: targetUser.name,
            userName: targetUser.userName,
            image: targetUser.image,
            isVerified: targetUser.isVerified || false,
            isFake: targetUser.isFake || false,
            isOnline: targetUser.isOnline || false,
            chatTopicId: null,
            otherUserChatUnlockPrice: targetUser.chatUnlockPrice || 0,
            otherUserChatMessageLimit: targetUser.chatMessageLimit || 0,
          });
        }
      })
    );

    // Sort existing chats by recent message time
    existingChatTopics.sort((a, b) => new Date(b.lastMessageTime || 0) - new Date(a.lastMessageTime || 0));
    nonChatUsers.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    // Paginate results
    const paginatedChats = existingChatTopics.slice(skip, skip + limit);
    const paginatedUsers = nonChatUsers.slice(skip, skip + limit);

    const hasMore = (skip + limit) < Math.max(existingChatTopics.length, nonChatUsers.length);

    return res.status(200).json({
      status: true,
      message: (existingChatTopics.length > 0 || nonChatUsers.length > 0) ? "Success" : "No results found.",
      data: paginatedChats, // Backward compatibility for legacy callers
      chatTopics: paginatedChats,
      nonChatUsers: paginatedUsers,
      pagination: {
        hasMore,
        nextStart: start + 1,
        totalChats: existingChatTopics.length,
        totalNonChatUsers: nonChatUsers.length
      }
    });
  } catch (error) {
    console.error("Error in chatWithUserSearch:", error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// get recent chat with user
exports.recentChatWithUsers = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(400).json({ status: false, message: "userId is required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);

    const [user, recentChats] = await Promise.all([
      User.findById(userId),
      ChatTopic.aggregate([
        {
          $match: {
            $or: [
              { $and: [{ senderUserId: userId }, { isDeletedBySender: false }] },
              { $and: [{ receiverUserId: userId }, { isDeletedByReceiver: false }] }
            ],
          },
        },
        {
          $lookup: {
            from: "users",
            let: { senderUserId: "$senderUserId", receiverUserId: "$receiverUserId" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $cond: {
                      if: { $eq: ["$$senderUserId", userId] },
                      then: { $eq: ["$$receiverUserId", "$_id"] },
                      else: { $eq: ["$$senderUserId", "$_id"] },
                    },
                  },
                },
              },
            ],
            as: "user",
          },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
        {
          $lookup: {
            from: "chats",
            localField: "chatId",
            foreignField: "_id",
            as: "chat",
          },
        },
        { $unwind: { path: "$chat", preserveNullAndEmptyArrays: false } },
        {
          $project: {
            name: "$user.name",
            userName: "$user.userName",
            image: "$user.image",
            isOnline: "$user.isOnline",
            isVerified: "$user.isVerified",
            userId: "$user._id",
          },
        },
        { $sort: { createdAt: -1 } },
        { $limit: 10 },
      ]),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "Blocked by admin." });
    }

    return res.status(200).json({ status: true, message: "Success", data: recentChats });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// get badge counts
exports.getBadgeCounts = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "UserId is required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);

    const [user, unreadMessageRequestCount, chatTopics] = await Promise.all([
      User.findById(userId),
      ChatRequestTopic.countDocuments({ status: 1, receiverUserId: userId }),
      ChatTopic.find({
        $or: [
          { senderUserId: userId, isDeletedBySender: false },
          { receiverUserId: userId, isDeletedByReceiver: false },
        ],
        isAccepted: true,
      }),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "Blocked by admin." });
    }

    const unreadChatCount = await Chat.countDocuments({
      chatTopicId: { $in: chatTopics.map((topic) => topic._id) },
      senderUserId: { $ne: userId },
      isRead: false,
    });

    return res.status(200).json({
      status: true,
      message: "Success",
      totalUnreadMessages: unreadChatCount || 0,
      totalPendingRequests: unreadMessageRequestCount || 0,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};
