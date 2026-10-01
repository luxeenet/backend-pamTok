// const WatchHistory = require("../../models/watchHistory.model");

// //import model
// const User = require("../../models/user.model");
// const Video = require("../../models/video.model");

// //when user view the video create watchHistory of the particular video
// exports.createWatchHistory = async (req, res) => {
//   try {
//     if (!req.query.userId || !req.query.videoId) {
//       return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
//     }

//     const [user, video] = await Promise.all([User.findOne({ _id: req.query.userId }), Video.findOne({ _id: req.query.videoId })]);

//     if (!user) {
//       return res.status(200).json({ status: false, message: "user does not found." });
//     }

//     if (user.isBlock) {
//       return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//     }

//     if (!video) {
//       return res.status(200).json({ status: false, message: "video does not found." });
//     }

//     const watchHistory = new WatchHistory();
//     watchHistory.userId = user._id;
//     watchHistory.videoId = video._id;
//     watchHistory.videoUserId = video.userId;
//     await watchHistory.save();

//     return res.status(200).json({ status: true, message: "When user view the video then created watchHistory for that video." });
//   } catch (error) {
//     console.log(error);
//     return res.status(500).json({
//       status: false,
//       message: error.message || "Internal Server Error",
//     });
//   }
// };
// const WatchHistory = require("../../models/watchHistory.model");

// //import model
// const User = require("../../models/user.model");
// const Video = require("../../models/video.model");

// //when user view the video create watchHistory of the particular video
// exports.createWatchHistory = async (req, res) => {
//   try {
//     if (!req.query.userId || !req.query.videoId) {
//       return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
//     }

//     const [user, video] = await Promise.all([User.findOne({ _id: req.query.userId }), Video.findOne({ _id: req.query.videoId })]);

//     if (!user) {
//       return res.status(200).json({ status: false, message: "user does not found." });
//     }

//     if (user.isBlock) {
//       return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//     }

//     if (!video) {
//       return res.status(200).json({ status: false, message: "video does not found." });
//     }

//     const watchHistory = new WatchHistory();
//     watchHistory.userId = user._id;
//     watchHistory.videoId = video._id;
//     watchHistory.videoUserId = video.userId;

//     video.viewCount += 1;
//     const videoUser = await User.findById(video.userId);
//     if (videoUser) {
//       videoUser.totalViews += 1;
//       await videoUser.save();
//     }

//     await Promise.all([watchHistory.save(), video.save()]);


//     return res.status(200).json({ status: true, message: "When user view the video then created watchHistory for that video." });
//   } catch (error) {
//     console.log(error);
//     return res.status(500).json({
//       status: false,
//       message: error.message || "Internal Server Error",
//     });
//   }
// };
const WatchHistory = require("../../models/watchHistory.model");
const mongoose = require("mongoose");

//import model
const User = require("../../models/user.model");
const Video = require("../../models/video.model");
const FollowerFollowing = require("../../models/followerFollowing.model");

//when user view the video create watchHistory of the particular video
exports.createWatchHistory = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.videoId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const [user, video] = await Promise.all([User.findOne({ _id: req.query.userId }), Video.findOne({ _id: req.query.videoId })]);

    if (!user) {
      return res.status(200).json({ status: false, message: "user does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!video) {
      return res.status(200).json({ status: false, message: "video does not found." });
    }

    await WatchHistory.findOneAndUpdate(
      { userId: user._id, videoId: video._id },
      { videoUserId: video.userId, createdAt: new Date() },
      { upsert: true, new: true }
    );

    return res.status(200).json({ status: true, message: "When user view the video then created watchHistory for that video." });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

// get recently watched history for a user
exports.getWatchHistory = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);

    const historyItems = await WatchHistory.aggregate([
      {
        $match: { userId: userId }
      },
      {
        $sort: { createdAt: -1 }
      },
      {
        $group: {
          _id: "$videoId",
          watchedAt: { $first: "$createdAt" }
        }
      },
      {
        $sort: { watchedAt: -1 }
      },
      {
        $limit: 10
      }
    ]);

    if (!historyItems || historyItems.length === 0) {
      return res.status(200).json({ status: true, message: "Success", data: [] });
    }

    const videoIds = historyItems.map(item => item._id);

    const MatchQuery = {
      _id: { $in: videoIds },
      isProcessing: { $ne: true }
    };

    const videos = await Video.aggregate([
      {
        $match: MatchQuery
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
      {
        $lookup: {
          from: "songs",
          localField: "songId",
          foreignField: "_id",
          as: "song",
        },
      },
      {
        $unwind: {
          path: "$song",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "hashtags",
          localField: "hashTagId",
          foreignField: "_id",
          as: "hashTag",
        },
      },
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          let: { videoId: "$_id" },
          pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$videoId", "$$videoId"] }, { $eq: ["$userId", userId] }] } } }],
          as: "likes",
        },
      },
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          localField: "_id",
          foreignField: "videoId",
          as: "totalLikes",
        },
      },
      {
        $lookup: {
          from: "postorvideocomments",
          localField: "_id",
          foreignField: "videoId",
          as: "totalComments",
        },
      },
      {
        $lookup: {
          from: "watchhistories",
          localField: "_id",
          foreignField: "videoId",
          as: "views",
        },
      },
      {
        $addFields: {
          isLike: { $cond: { if: { $gt: [{ $size: "$likes" }, 0] }, then: true, else: false } },
          totalLikes: { $size: "$totalLikes" },
          totalComments: { $size: "$totalComments" },
          totalViews: { $size: "$views" },
        },
      },
      {
        $project: {
          videoImage: 1,
          images: 1,
          type: 1,
          songId: 1,
          videoUrl: 1,
          caption: 1,
          isBanned: 1,
          hashTag: "$hashTag.hashTag",
          userId: "$user._id",
          name: "$user.name",
          userName: "$user.userName",
          userImage: "$user.image",
          isVerified: "$user.isVerified",
          isLike: 1,
          likeCount: "$totalLikes",
          commentCount: "$totalComments",
          viewCount: "$totalViews",
          createdAt: 1,
          songLink: "$song.songLink",
          songTitle: "$song.songTitle",
          singerName: "$song.singerName",
          songImage: "$song.songImage",
          playlistId: 1,
          isReel: 1
        }
      }
    ]);

    // Sort videos in the order of videoIds (most recent first)
    const followingList = userId ? await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId") : [];
    const followingStrings = new Set(followingList.map(id => id.toString()));

    const sortedVideos = videoIds.map(id => {
      const video = videos.find(v => v._id.toString() === id.toString());
      if (video) {
        video.isFollow = video.userId ? followingStrings.has(video.userId.toString()) : false;
        video.isFollowing = video.isFollow;
      }
      return video;
    }).filter(Boolean);

    return res.status(200).json({
      status: true,
      message: "Watch history retrieved successfully.",
      data: sortedVideos
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// get full watch history grouped by date
exports.getFullWatchHistory = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const page = req.query.page ? parseInt(req.query.page) : null;
    const limit = req.query.limit ? parseInt(req.query.limit) : null;

    const pipeline = [
      {
        $match: { userId: userId }
      },
      {
        $sort: { createdAt: -1 }
      }
    ];

    if (page && limit) {
      pipeline.push({ $skip: (page - 1) * limit });
      pipeline.push({ $limit: limit });
    }

    pipeline.push(
      {
        $lookup: {
          from: "videos",
          localField: "videoId",
          foreignField: "_id",
          as: "video"
        }
      },
      { $unwind: "$video" },
      {
        $match: { "video.isProcessing": { $ne: true } }
      },
      {
        $lookup: {
          from: "users",
          localField: "video.userId",
          foreignField: "_id",
          as: "user"
        }
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
      {
        $lookup: {
          from: "songs",
          localField: "video.songId",
          foreignField: "_id",
          as: "song"
        }
      },
      { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "hashtags",
          localField: "video.hashTagId",
          foreignField: "_id",
          as: "hashTag"
        }
      },
      {
        $lookup: {
          from: "playlists",
          localField: "video.playlistId",
          foreignField: "_id",
          as: "playlist"
        }
      },
      { $unwind: { path: "$playlist", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          let: { videoId: "$video._id" },
          pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$videoId", "$$videoId"] }, { $eq: ["$userId", userId] }] } } }],
          as: "likes"
        }
      },
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          localField: "video._id",
          foreignField: "videoId",
          as: "totalLikes"
        }
      },
      {
        $lookup: {
          from: "postorvideocomments",
          localField: "video._id",
          foreignField: "videoId",
          as: "totalComments"
        }
      },
      {
        $lookup: {
          from: "watchhistories",
          localField: "video._id",
          foreignField: "videoId",
          as: "views"
        }
      },
      {
        $addFields: {
          "video.isLike": { $cond: { if: { $gt: [{ $size: "$likes" }, 0] }, then: true, else: false } },
          "video.likeCount": { $size: "$totalLikes" },
          "video.commentCount": { $size: "$totalComments" },
          "video.viewCount": { $size: "$views" },
          "video.name": "$user.name",
          "video.userName": "$user.userName",
          "video.userImage": "$user.image",
          "video.isVerified": "$user.isVerified",
          "video.userId": "$user._id",
          "video.songLink": "$song.songLink",
          "video.songTitle": "$song.songTitle",
          "video.singerName": "$song.singerName",
          "video.songImage": "$song.songImage",
          "video.hashTag": "$hashTag.hashTag",
          "video.playlistTitle": { $ifNull: ["$playlist.title", "$video.playlistTitle"] },
          "video.isReel": {
            $ifNull: [
              "$video.isReel",
              { $cond: { if: { $eq: ["$video.playlistId", null] }, then: true, else: false } }
            ]
          }
        }
      },
      {
        $project: {
          dateStr: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          video: 1,
          createdAt: 1
        }
      },
      {
        $group: {
          _id: "$dateStr",
          videos: { $push: "$video" }
        }
      }
    );

    const history = await WatchHistory.aggregate(pipeline);

    const followingList = userId ? await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId") : [];
    const followingStrings = new Set(followingList.map(id => id.toString()));

    history.forEach(group => {
      if (group.videos) {
        group.videos.forEach(video => {
          video.isFollow = video.userId ? followingStrings.has(video.userId.toString()) : false;
          video.isFollowing = video.isFollow;
        });
      }
    });

    return res.status(200).json({
      status: true,
      message: "Full watch history retrieved successfully.",
      data: history
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};
