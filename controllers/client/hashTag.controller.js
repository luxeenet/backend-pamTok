const HashTag = require("../../models/hashTag.model");

//import model
const HashTagUsageHistory = require("../../models/hashTagUsageHistory.model");
const User = require("../../models/user.model");

//mongoose
const mongoose = require("mongoose");

//day.js
const dayjs = require("dayjs");

//craete hashTag by user
exports.createHashTag = async (req, res) => {
  try {
    if (!req.body.hashTag) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    // Split input by space, comma, or # to extract individual hashtags
    const tags = req.body.hashTag
      .replace(/#/g, " ")
      .split(/[\s,]+/)
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0);

    if (tags.length === 0) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const createdTags = [];
    for (const tag of tags) {
      let hashTagObj = await HashTag.findOne({ hashTag: tag });
      if (!hashTagObj) {
        hashTagObj = new HashTag();
        hashTagObj.hashTag = tag;
        await hashTagObj.save();
      }
      createdTags.push(hashTagObj);
    }

    // If there is only 1 hashtag, return it in the normal format
    if (createdTags.length === 1) {
      return res.status(200).json({
        status: true,
        message: "HashTag created.",
        data: createdTags[0],
      });
    }

    // For multiple hashtags, join their IDs and names with commas so that
    // the frontend can treat it as one comma-separated value which works
    // perfectly with the backend's split(",") when saving videos/posts.
    const combinedData = {
      _id: createdTags.map((t) => t._id.toString()).join(","),
      hashTag: createdTags.map((t) => t.hashTag).join(","),
      createdAt: createdTags[0].createdAt,
      updatedAt: createdTags[0].updatedAt,
    };

    return res.status(200).json({
      status: true,
      message: "HashTags created.",
      data: combinedData,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//get all hashTag (when add the video by particular user)
exports.hashtagDrop = async (req, res) => {
  try {
    if (req.query.hashTag) {
      const searchHashTag = req.query.hashTag.trim();

      const hashTag = await HashTag.find({ hashTag: { $regex: searchHashTag, $options: "i" } })
        .select("hashTag")
        .sort({ createdAt: -1 })
        .lean();

      // Calculate total usage count for each hashtag
      const hashTags = await Promise.all(
        hashTag.map(async (hashTag) => {
          const count = await HashTagUsageHistory.countDocuments({ hashTagId: hashTag._id });
          return { ...hashTag, totalHashTagUsedCount: count };
        })
      );

      return res.status(200).json({
        status: true,
        message: "Retrieve hashtags when video uploaded by the user.",
        data: hashTags,
      });
    } else {
      const hashTag = await HashTag.find().select("hashTag").sort({ createdAt: -1 }).lean();

      // Calculate total usage count for each hashtag
      const hashTags = await Promise.all(
        hashTag.map(async (hashTag) => {
          const count = await HashTagUsageHistory.countDocuments({ hashTagId: hashTag._id });
          return { ...hashTag, totalHashTagUsedCount: count };
        })
      );

      return res.status(200).json({
        status: true,
        message: "Retrieve hashtags when video uploaded by the user.",
        data: hashTags,
      });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//get particular hashTag's video
exports.videosOfHashTag = async (req, res) => {
  try {
    const { hashTagId, userId } = req.query;
    if (!hashTagId) {
      return res.status(200).json({ status: false, message: "hashTagId must be required." });
    }
    if (!userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const hashTagObjectId = new mongoose.Types.ObjectId(hashTagId);
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const [user, hashTag, videos] = await Promise.all([
      User.findOne({ _id: userObjectId }).lean(),
      HashTag.findOne({ _id: hashTagObjectId }).lean(),
      HashTagUsageHistory.aggregate([
        { $match: { hashTagId: hashTagObjectId, videoId: { $ne: null } } },
        {
          $lookup: {
            from: "videos",
            localField: "videoId",
            foreignField: "_id",
            as: "video",
          },
        },
        { $unwind: "$video" },
        { $match: { "video.showInFeed": { $ne: false }, "video.isProcessing": { $ne: true } } },
        {
          $lookup: {
            from: "users",
            localField: "video.userId",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: "$user" },
        {
          $lookup: {
            from: "songs",
            localField: "video.songId",
            foreignField: "_id",
            as: "song",
          },
        },
        {
          $unwind: {
            path: "$song",
            preserveNullAndEmptyArrays: true, //to include documents with empty 'song' array (when songId is null)
          },
        },
        {
          $lookup: {
            from: "hashtags",
            localField: "video.hashTagId",
            foreignField: "_id",
            as: "hashTag",
          },
        },
        {
          $lookup: {
            from: "likehistoryofpostorvideos",
            localField: "video._id",
            foreignField: "videoId",
            as: "likes",
          },
        },
        {
          $lookup: {
            from: "postorvideocomments",
            localField: "video._id",
            foreignField: "videoId",
            as: "comments",
          },
        },
        {
          $addFields: {
            isLike: { $in: [userObjectId, "$likes.userId"] },
            totalLikes: { $size: "$likes" },
            totalComments: { $size: "$comments" },
          },
        },
        {
          $project: {
            isReel: { $ifNull: ["$video.isReel", { $cond: { if: { $eq: ["$video.playlistId", null] }, then: true, else: false } }] },
            playlistId: "$video.playlistId",
            playlistTitle: "$video.playlistTitle",
            type: "$video.type",
            images: "$video.images",
            videoId: "$video._id",
            videoImage: "$video.videoImage",
            videoUrl: "$video.videoUrl",
            caption: "$video.caption",
            songId: "$video.songId",
            createdAt: "$video.createdAt",
            userId: "$user._id",
            name: "$user.name",
            userName: "$user.userName",
            userIsFake: "$user.isFake",
            userImage: "$user.image",
            isVerified: "$user.isVerified",
            hashTag: "$hashTag.hashTag",

            songTitle: "$song.songTitle",
            songImage: "$song.songImage",
            songLink: "$song.songLink",
            singerName: "$song.singerName",

            isLike: 1,
            totalLikes: 1,
            totalComments: 1,
          },
        },
        { $sort: { createdAt: -1 } },
      ]),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (!hashTag) {
      return res.status(200).json({ status: false, message: "HashTag does not found." });
    }

    const reels = videos.filter(v => v.isReel === true);
    const playlistVideos = videos.filter(v => v.isReel === false || (v.playlistId !== null && v.playlistId !== undefined));

    return res.status(200).json({
      status: true,
      message: "Successfully retrieved videos with hashtag details.",
      data: videos,
      reels: reels,
      playlistVideos: playlistVideos
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//get particular hashTag's post
exports.postsOfHashTag = async (req, res) => {
  try {
    const { hashTagId, userId } = req.query;
    if (!hashTagId) {
      return res.status(200).json({ status: false, message: "hashTagId must be required." });
    }
    if (!userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    let now = dayjs();
    const hashTagObjectId = new mongoose.Types.ObjectId(hashTagId);
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const [user, hashTag, posts] = await Promise.all([
      User.findOne({ _id: userObjectId }).lean(),
      HashTag.findOne({ _id: hashTagObjectId }).lean(),
      HashTagUsageHistory.aggregate([
        { $match: { hashTagId: hashTagObjectId, postId: { $ne: null } } },
        {
          $lookup: {
            from: "posts",
            localField: "postId",
            foreignField: "_id",
            as: "post",
          },
        },
        { $unwind: "$post" },
        {
          $lookup: {
            from: "users",
            localField: "post.userId",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: "$user" },
        {
          $lookup: {
            from: "hashtags",
            localField: "post.hashTagId",
            foreignField: "_id",
            as: "hashTag",
          },
        },
        {
          $lookup: {
            from: "likehistoryofpostorvideos",
            localField: "post._id",
            foreignField: "postId",
            as: "likes",
          },
        },
        {
          $lookup: {
            from: "postorvideocomments",
            localField: "post._id",
            foreignField: "postId",
            as: "comments",
          },
        },
        {
          $addFields: {
            isLike: { $in: [userObjectId, "$likes.userId"] },
            totalLikes: { $size: "$likes" },
            totalComments: { $size: "$comments" },
          },
        },
        {
          $project: {
            postId: "$post._id",
            caption: "$post.caption",
            mainPostImage: "$post.mainPostImage",
            postImage: "$post.postImage",
            createdAt: "$post.createdAt",
            userId: "$user._id",
            name: "$user.name",
            userName: "$user.userName",
            userImage: "$user.image",
            isVerified: "$user.isVerified",
            isFake: "$user.isFake",
            hashTag: "$hashTag.hashTag",
            isLike: 1,
            totalLikes: 1,
            totalComments: 1,
            time: {
              $let: {
                vars: {
                  timeDiff: { $subtract: [now.toDate(), "$post.createdAt"] },
                },
                in: {
                  $concat: [
                    {
                      $switch: {
                        branches: [
                          {
                            case: { $gte: ["$$timeDiff", 31536000000] },
                            then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 31536000000] } } }, " years ago"] },
                          },
                          {
                            case: { $gte: ["$$timeDiff", 2592000000] },
                            then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 2592000000] } } }, " months ago"] },
                          },
                          {
                            case: { $gte: ["$$timeDiff", 604800000] },
                            then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 604800000] } } }, " weeks ago"] },
                          },
                          {
                            case: { $gte: ["$$timeDiff", 86400000] },
                            then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 86400000] } } }, " days ago"] },
                          },
                          {
                            case: { $gte: ["$$timeDiff", 3600000] },
                            then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 3600000] } } }, " hours ago"] },
                          },
                          {
                            case: { $gte: ["$$timeDiff", 60000] },
                            then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 60000] } } }, " minutes ago"] },
                          },
                          {
                            case: { $gte: ["$$timeDiff", 1000] },
                            then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 1000] } } }, " seconds ago"] },
                          },
                          { case: true, then: "Just now" },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        },
        { $sort: { createdAt: -1 } },
      ]),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (!hashTag) {
      return res.status(200).json({ status: false, message: "HashTag does not found." });
    }

    return res.status(200).json({
      status: true,
      message: "Successfully retrieved posts with hashtag details.",
      data: posts,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};



// Get top 10 trending hashtags based on recent video usage and likes
exports.getTrendingHashtags = async (req, res) => {
  try {
    // Define the "Trending" window (last 24 hours)
    const extraScoreTime = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const trendingTags = await Video.aggregate([
      // 1. Only look at recent, active, and FULLY PROCESSED videos
      { $match: { createdAt: { $gte: extraScoreTime }, isBanned: false, showInFeed: { $ne: false }, isProcessing: { $ne: true } } },

      // 2. Break down the hashTagId array to count each tag
      { $unwind: "$hashTagId" },

      // 3. Group and count usage + engagement
      {
        $group: {
          _id: "$hashTagId",
          usageCount: { $sum: 1 },
          totalLikes: { $sum: "$likeCount" }
        }
      },

      // 4. Calculate Trending Score (Usage is heavy, Likes are a bonus)
      {
        $addFields: {
          trendingScore: { $add: ["$usageCount", { $divide: ["$totalLikes", 10] }] }
        }
      },

      // 5. Sort by score
      { $sort: { trendingScore: -1 } },
      { $limit: 10 },

      // 6. Join with the Hashtag collection to get the Name
      {
        $lookup: {
          from: "hashtags",
          localField: "_id",
          foreignField: "_id",
          as: "tagDetails"
        }
      },
      { $unwind: "$tagDetails" },

      // 7. Project final clean data
      {
        $project: {
          _id: 0,
          hashTagId: "$_id",
          hashTag: "$tagDetails.hashTag", // Matching your schema's field name
          image: "$tagDetails.image",
          usageCount: 1,
          trendingScore: 1
        }
      }
    ]);

    return res.status(200).json({
      status: true,
      message: "Trending hashtags retrieved successfully.",
      data: trendingTags
    });

  } catch (error) {
    console.error("Trending Error:", error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error"
    });
  }
};