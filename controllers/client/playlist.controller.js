const Playlist = require("../../models/playlist.model");
const Video = require("../../models/video.model");
const User = require("../../models/user.model");
const History = require("../../models/history.model");
const FollowerFollowing = require("../../models/followerFollowing.model");
const mongoose = require("mongoose");
const { HISTORY_TYPE } = require("../../types/constant");
const { generateHistoryUniqueId } = require("../../util/generateHistoryUniqueId");
const storageService = require("../../services/storage/StorageService");
const LikeHistoryOfPostOrVideo = require("../../models/likeHistoryOfpostOrvideo.model");
const SavedVideo = require("../../models/savedVideo.model");

// Create Playlist
exports.createPlaylist = async (req, res) => {
  try {
    if (!req.query.userId || !req.body.title) {
      return res.status(200).json({ status: false, message: "userId and title are required." });
    }

    const user = await User.findById(req.query.userId);
    if (!user) return res.status(200).json({ status: false, message: "User not found." });

    const playlist = new Playlist({
      userId: user._id,
      title: req.body.title,
      description: req.body.description || "",
      coins: req.body.coins || 0,
    });

    if (req.file) {
      const uploadResult = await storageService.uploadFile(req.file, "playlists");
      playlist.image = uploadResult.url;
    }

    await playlist.save();

    return res.status(200).json({ status: true, message: "Playlist created successfully.", data: playlist });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Update Playlist
exports.updatePlaylist = async (req, res) => {
  try {
    if (!req.query.playlistId) {
      return res.status(200).json({ status: false, message: "playlistId is required." });
    }

    const playlist = await Playlist.findById(req.query.playlistId);
    if (!playlist) return res.status(200).json({ status: false, message: "Playlist not found." });

    if (req.body.title) playlist.title = req.body.title;
    if (req.body.description) playlist.description = req.body.description;
    if (req.body.coins !== undefined) playlist.coins = req.body.coins;

    if (req.file) {
      if (playlist.image) await storageService.deleteFile(playlist.image);
      const uploadResult = await storageService.uploadFile(req.file, "playlists");
      playlist.image = uploadResult.url;
    }

    await playlist.save();

    return res.status(200).json({ status: true, message: "Playlist updated successfully.", data: playlist });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Delete Playlist
exports.deletePlaylist = async (req, res) => {
  try {
    if (!req.query.playlistId) {
      return res.status(200).json({ status: false, message: "playlistId is required." });
    }

    const playlist = await Playlist.findById(req.query.playlistId);
    if (!playlist) return res.status(200).json({ status: false, message: "Playlist not found." });

    // Detach all videos from this playlist
    await Video.updateMany({ playlistId: playlist._id }, { $set: { playlistId: null } });

    if (playlist.image) await storageService.deleteFile(playlist.image);
    await playlist.deleteOne();

    return res.status(200).json({ status: true, message: "Playlist deleted successfully." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Get My Playlists
exports.getMyPlaylists = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const playlists = await Playlist.find({ userId: req.query.userId }).sort({ createdAt: -1 });

    return res.status(200).json({ status: true, message: "My playlists fetched.", data: playlists });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Get User Playlists
exports.getUserPlaylists = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const playlists = await Playlist.find({ userId: req.query.userId, isBanned: false, showInFeed: true }).sort({ createdAt: -1 });

    return res.status(200).json({ status: true, message: "User playlists fetched.", data: playlists });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Get Playlist Details (Videos in Order - YouTube like)
exports.getPlaylistDetails = async (req, res) => {
  try {
    if (!req.query.playlistId) {
      return res.status(200).json({ status: false, message: "playlistId is required." });
    }

    const userId = req.query.userId ? new mongoose.Types.ObjectId(req.query.userId) : null;
    const playlistId = new mongoose.Types.ObjectId(req.query.playlistId);

    let playlist = await Playlist.findById(playlistId).populate("userId", "name userName image isVerified");
    let videos = [];

    // Check if the requesting user is the playlist owner
    const playlistOwnerId = playlist && playlist.userId && (playlist.userId._id || playlist.userId);
    const isOwner = userId && playlistOwnerId && userId.toString() === playlistOwnerId.toString();

    if (!playlist) {
      // Fallback: Check if it is a Video ID
      const singleVideo = await Video.findById(playlistId).populate("userId", "name userName image isVerified");
      if (!singleVideo) {
        return res.status(200).json({ status: false, message: "Playlist or Video not found." });
      }

      if (singleVideo.playlistId) {
        playlist = await Playlist.findById(singleVideo.playlistId).populate("userId", "name userName image isVerified");
        if (playlist) {
          const playlistOwnerId = playlist.userId && (playlist.userId._id || playlist.userId);
          const isOwner = userId && playlistOwnerId && userId.toString() === playlistOwnerId.toString();
          const videoQuery = { playlistId: playlist._id, isBanned: false };
          if (!isOwner) {
            videoQuery.isProcessing = false;
          }
          videos = await Video.find(videoQuery)
            .populate("userId", "name userName image isVerified")
            .sort({ playlistOrder: 1, createdAt: 1 })
            .lean();
        }
      }

      if (!playlist) {
        playlist = {
          _id: singleVideo._id,
          title: singleVideo.caption || "Single Video",
          description: singleVideo.caption || "Single Video",
          image: singleVideo.videoImage || "",
          coins: 0,
          userId: singleVideo.userId,
          createdAt: singleVideo.createdAt,
          updatedAt: singleVideo.updatedAt,
          isSingleVideo: true,
          isReel: singleVideo.isReel === true || (singleVideo.isReel === undefined && singleVideo.playlistId === null),
          _doc: {
            _id: singleVideo._id,
            title: singleVideo.caption || "Single Video",
            description: singleVideo.caption || "Single Video",
            image: singleVideo.videoImage || "",
            coins: 0,
            userId: singleVideo.userId,
            createdAt: singleVideo.createdAt,
            updatedAt: singleVideo.updatedAt,
            isSingleVideo: true,
            isReel: singleVideo.isReel === true || (singleVideo.isReel === undefined && singleVideo.playlistId === null),
          }
        };

        const activeVideoObj = singleVideo.toObject ? singleVideo.toObject() : singleVideo;
        videos = [activeVideoObj];
      }
    } else {
      const videoQuery = { playlistId: playlistId, isBanned: false };
      if (!isOwner) {
        videoQuery.isProcessing = false;
      }
      videos = await Video.find(videoQuery)
        .populate("userId", "name userName image isVerified")
        .sort({ playlistOrder: 1, createdAt: 1 })
        .lean();
    }

    // Check follow status of the playlist creator
    let isFollow = false;
    if (userId && playlist.userId) {
      const followRecord = await FollowerFollowing.findOne({
        fromUserId: userId,
        toUserId: playlist.userId._id
      });
      if (followRecord) {
        isFollow = true;
      }
    }

    // Check if user has purchased this playlist
    let isPlaylistPurchased = false;
    if (userId) {
      const purchaseRecord = await History.findOne({
        userId: userId,
        otherUserId: playlist.userId._id,
        type: HISTORY_TYPE.PLAYLIST_PURCHASE,
        videoId: null,
        reason: playlist._id.toString()
      });
      if (purchaseRecord || userId.toString() === playlist.userId._id.toString()) {
        isPlaylistPurchased = true;
      }
    }

    // Map lock status, likes, saves, and creator follow status
    const videoIds = videos.map(v => v._id);
    const purchasedVideoIds = userId ? await History.find({
      userId: userId,
      type: HISTORY_TYPE.VIDEO_WATCH_PURCHASE,
      videoId: { $in: videoIds }
    }).distinct("videoId") : [];

    const purchasedVideoSet = new Set(purchasedVideoIds.map(id => id.toString()));

    // Fetch user likes, saves, and followed creators for all videos in the list
    const userLikes = userId ? await LikeHistoryOfPostOrVideo.find({ userId }).distinct("videoId") : [];
    const userSaved = userId ? await SavedVideo.find({ userId }).distinct("videoId") : [];

    const uploaderIds = videos.map(v => v.userId ? (v.userId._id || v.userId) : null).filter(id => id != null);
    const followedUsers = userId ? await FollowerFollowing.find({
      fromUserId: userId,
      toUserId: { $in: uploaderIds }
    }).distinct("toUserId") : [];

    // Query follower counts for all uploaders
    const followersCounts = await FollowerFollowing.aggregate([
      { $match: { toUserId: { $in: uploaderIds } } },
      { $group: { _id: "$toUserId", count: { $sum: 1 } } }
    ]);
    const followersMap = {};
    for (const f of followersCounts) {
      followersMap[f._id.toString()] = f.count;
    }

    // Query follower count dynamically for playlist creator
    let followersCount = 0;
    if (playlist.userId) {
      const creatorIdStr = (playlist.userId._id || playlist.userId).toString();
      followersCount = followersMap[creatorIdStr] || 0;
      if (followersCount === 0) {
        followersCount = await FollowerFollowing.countDocuments({ toUserId: creatorIdStr });
      }
    }

    const likedVideoSet = new Set(userLikes.map(id => id.toString()));
    const savedVideoSet = new Set(userSaved.map(id => id.toString()));
    const followedSet = new Set(followedUsers.map(id => id.toString()));

    const deepLinkBase = (global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com";
    const resultVideos = videos.map(video => {
      const isLocked = video.coins > 0 && !isPlaylistPurchased && !purchasedVideoSet.has(video._id.toString()) && (userId ? userId.toString() !== video.userId.toString() : true);
      const isLike = likedVideoSet.has(video._id.toString());
      const isSaved = savedVideoSet.has(video._id.toString());
      const uploaderIdStr = video.userId ? (video.userId._id ? video.userId._id.toString() : video.userId.toString()) : "";
      const isFollowVideoCreator = followedSet.has(uploaderIdStr);
      const uploaderFollowers = followersMap[uploaderIdStr] || 0;
      const sharePath = "/l/";

      return {
        ...video,
        isLocked,
        isPlaylistPurchased,
        isLike,
        isSaved,
        isFollow: isFollowVideoCreator,
        followers: uploaderFollowers,
        shareLink: `${deepLinkBase}${sharePath}${playlist._id.toString()}`
      };
    });

    return res.status(200).json({
      status: true,
      message: "Playlist details fetched.",
      data: {
        ...playlist._doc,
        isFollow: isFollow,
        isPurchased: isPlaylistPurchased,
        followers: followersCount,
        videos: resultVideos
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Purchase Playlist
exports.purchasePlaylist = async (req, res) => {
  try {
    const userIdVal = req.query.userId || req.body.userId;
    const playlistIdVal = req.query.playlistId || req.body.playlistId;

    if (!userIdVal || !playlistIdVal) {
      return res.status(200).json({ status: false, message: "userId and playlistId are required." });
    }

    const userId = new mongoose.Types.ObjectId(userIdVal);
    const playlistId = new mongoose.Types.ObjectId(playlistIdVal);

    const [user, playlist] = await Promise.all([
      User.findById(userId),
      Playlist.findById(playlistId)
    ]);

    if (!user) return res.status(200).json({ status: false, message: "User not found." });
    if (!playlist) return res.status(200).json({ status: false, message: "Playlist not found." });

    if (user.coin < playlist.coins) {
      return res.status(200).json({ status: false, message: "Insufficient coins." });
    }

    const creator = await User.findById(playlist.userId);
    if (!creator) return res.status(200).json({ status: false, message: "Creator not found." });

    // Check if already purchased
    const existing = await History.findOne({
      userId: user._id,
      type: HISTORY_TYPE.PLAYLIST_PURCHASE,
      reason: playlist._id.toString()
    });
    if (existing) return res.status(200).json({ status: false, message: "Already purchased." });

    const uniqueIdBuyer = generateHistoryUniqueId();
    const uniqueIdCreator = generateHistoryUniqueId();

    await Promise.all([
      User.updateOne({ _id: user._id }, { $inc: { coin: -playlist.coins } }),
      User.updateOne({ _id: creator._id }, { $inc: { coin: playlist.coins, receivedCoin: playlist.coins } }),
      History.create({
        userId: user._id,
        otherUserId: creator._id,
        coin: playlist.coins,
        type: HISTORY_TYPE.PLAYLIST_PURCHASE,
        uniqueId: uniqueIdBuyer,
        reason: playlist._id.toString(),
        date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
      }),
      History.create({
        userId: creator._id,
        otherUserId: user._id,
        coin: playlist.coins,
        type: HISTORY_TYPE.PLAYLIST_PURCHASE,
        uniqueId: uniqueIdCreator,
        reason: playlist._id.toString(),
        date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
      })
    ]);

    try {
      const { sendNotification } = require("../../util/notificationHelper");
      sendNotification({
        userId: creator._id,
        title: "New Playlist Purchased! 💰",
        body: `${user.name || user.userName || 'A user'} unlocked your playlist for ${playlist.coins} coins!`,
        type: "PLAYLIST_PURCHASE",
        contentId: playlist._id.toString(),
        senderId: user._id.toString(),
        senderName: user.name || user.userName,
        senderImage: user.image || "",
        ownerId: creator._id.toString(),
        fcmToken: creator.fcmToken || creator.token
      }).catch(err => console.error("Error sending playlist purchase notification:", err));
    } catch (e) {
      console.error("Notification trigger error:", e);
    }

    return res.status(200).json({ status: true, message: "Playlist purchased successfully." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Purchase Video
exports.purchaseVideo = async (req, res) => {
  try {
    const userIdVal = req.query.userId || req.body.userId;
    const videoIdVal = req.query.videoId || req.body.videoId;

    if (!userIdVal || !videoIdVal) {
      return res.status(200).json({ status: false, message: "userId and videoId are required." });
    }

    const userId = new mongoose.Types.ObjectId(userIdVal);
    const videoId = new mongoose.Types.ObjectId(videoIdVal);

    const [user, video] = await Promise.all([
      User.findById(userId),
      Video.findById(videoId)
    ]);

    if (!user) return res.status(200).json({ status: false, message: "User not found." });
    if (!video) return res.status(200).json({ status: false, message: "Video not found." });

    if (user.coin < video.coins) {
      return res.status(200).json({ status: false, message: "Insufficient coins." });
    }

    const creator = await User.findById(video.userId);
    if (!creator) return res.status(200).json({ status: false, message: "Creator not found." });

    // Check if already purchased
    const existing = await History.findOne({
      userId: user._id,
      type: HISTORY_TYPE.VIDEO_WATCH_PURCHASE,
      videoId: video._id
    });
    if (existing) return res.status(200).json({ status: false, message: "Already purchased." });

    const uniqueIdBuyer = generateHistoryUniqueId();
    const uniqueIdCreator = generateHistoryUniqueId();

    await Promise.all([
      User.updateOne({ _id: user._id }, { $inc: { coin: -video.coins } }),
      User.updateOne({ _id: creator._id }, { $inc: { coin: video.coins, receivedCoin: video.coins } }),
      History.create({
        userId: user._id,
        otherUserId: creator._id,
        coin: video.coins,
        type: HISTORY_TYPE.VIDEO_WATCH_PURCHASE,
        uniqueId: uniqueIdBuyer,
        videoId: video._id,
        date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
      }),
      History.create({
        userId: creator._id,
        otherUserId: user._id,
        coin: video.coins,
        type: HISTORY_TYPE.VIDEO_WATCH_PURCHASE,
        uniqueId: uniqueIdCreator,
        videoId: video._id,
        date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
      })
    ]);

    try {
      const { sendNotification } = require("../../util/notificationHelper");
      sendNotification({
        userId: creator._id,
        title: "Content Unlocked! 💰",
        body: `${user.name || user.userName || 'A user'} unlocked your video for ${video.coins} coins!`,
        type: "VIDEO_PURCHASE",
        contentId: video._id.toString(),
        senderId: user._id.toString(),
        senderName: user.name || user.userName,
        senderImage: user.image || "",
        ownerId: creator._id.toString(),
        fcmToken: creator.fcmToken || creator.token
      }).catch(err => console.error("Error sending video purchase notification:", err));
    } catch (e) {
      console.error("Notification trigger error:", e);
    }

    return res.status(200).json({ status: true, message: "Video purchased successfully." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Get Purchased Content (Videos and Playlists)
exports.getPurchasedContent = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);

    // 1. Fetch purchased playlists
    const playlistHistories = await History.find({
      userId: userId,
      type: HISTORY_TYPE.PLAYLIST_PURCHASE
    });

    const playlistIds = playlistHistories.map(h => {
      try {
        return new mongoose.Types.ObjectId(h.reason);
      } catch (e) {
        return null;
      }
    }).filter(id => id != null);

    const playlists = await Playlist.find({ _id: { $in: playlistIds } })
      .populate("userId", "name userName image isVerified")
      .sort({ createdAt: -1 });

    // 2. Fetch purchased videos
    const videoHistories = await History.find({
      userId: userId,
      type: HISTORY_TYPE.VIDEO_WATCH_PURCHASE
    });

    const videoIds = videoHistories.map(h => h.videoId).filter(id => id != null);

    const videos = await Video.find({ _id: { $in: videoIds } })
      .populate("userId", "name userName image isVerified")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      status: true,
      message: "Purchased content fetched successfully.",
      data: {
        playlists: playlists,
        videos: videos
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};
