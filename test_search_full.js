const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

const getVideoLookupAndProjectStages = (userObjectId) => [
    {
        $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            as: "userId"
        }
    },
    { $unwind: { path: "$userId", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "songs",
            localField: "songId",
            foreignField: "_id",
            as: "song"
        }
    },
    { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "videos",
            localField: "originalVideoId",
            foreignField: "_id",
            as: "originalVideo"
        }
    },
    { $unwind: { path: "$originalVideo", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "users",
            localField: "originalVideo.userId",
            foreignField: "_id",
            as: "originalCreator"
        }
    },
    { $unwind: { path: "$originalCreator", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "likehistoryofpostorvideos",
            let: { videoId: "$_id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$videoId", "$$videoId"] },
                                { $eq: ["$userId", userObjectId] }
                            ]
                        }
                    }
                }
            ],
            as: "userLike"
        }
    },
    { $unwind: { path: "$userLike", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "savedvideos",
            let: { videoId: "$_id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$videoId", "$$videoId"] },
                                { $eq: ["$userId", userObjectId] }
                            ]
                        }
                    }
                }
            ],
            as: "userSaved"
        }
    },
    { $unwind: { path: "$userSaved", preserveNullAndEmptyArrays: true } },
    {
        $project: {
            caption: 1,
            videoUrl720p: 1,
            videoUrl: 1,
            videoUrlMedium: 1,
            videoUrlLow: 1,
            videoImage: 1,
            images: 1,
            type: 1,
            songId: 1,
            originalVideoId: 1,
            isOriginalSound: 1,
            playlistId: 1,
            coins: 1,

            "userId._id": 1,
            "userId.name": 1,
            "userId.userName": 1,
            "userId.image": 1,
            "userId.isVerified": 1,

            viewCount: { $ifNull: ["$viewCount", 0] },
            likeCount: { $ifNull: ["$likeCount", 0] },
            commentCount: { $ifNull: ["$commentCount", 0] },
            isReel: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] },
            feedType: { $ifNull: ["$type", "video"] },

            isLike: { $cond: { if: "$userLike", then: true, else: false } },
            isSaved: { $cond: { if: "$userSaved", then: true, else: false } },
        }
    }
];

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const Video = require("./models/video.model");
    const Playlist = require("./models/playlist.model");
    const User = require("./models/user.model");
    const HashTag = require("./models/hashTag.model");
    const FollowerFollowing = require("./models/followerFollowing.model");

    const userObjectId = new mongoose.Types.ObjectId("69cbf88c99bff32b1904f106");
    const trimmedKeyword = "HLS";

    const [users, reels, videos, playlists, hashtags] = await Promise.all([
            // Search Users
            User.find({
                $or: [
                    { name: { $regex: trimmedKeyword, $options: "i" } },
                    { userName: { $regex: trimmedKeyword, $options: "i" } }
                ]
            })
                .select("name userName image isVerified isFake country followers")
                .limit(20),

            // Search Reels (Vertical Videos - must not belong to a playlist)
            Video.aggregate([
                {
                    $match: {
                        isBanned: { $ne: true },
                        showInFeed: { $ne: false },
                        isProcessing: { $ne: true },
                        caption: { $regex: trimmedKeyword, $options: "i" },
                        isReel: { $ne: false },
                        $or: [
                            { playlistId: null },
                            { playlistId: "" },
                            { playlistId: { $exists: false } }
                        ]
                    }
                },
                { $limit: 20 },
                ...getVideoLookupAndProjectStages(userObjectId)
            ]),

            // Search Videos (Landscape / Horizontal / Playlist Videos)
            Video.aggregate([
                {
                    $match: {
                        isBanned: { $ne: true },
                        showInFeed: { $ne: false },
                        isProcessing: { $ne: true },
                        caption: { $regex: trimmedKeyword, $options: "i" },
                        $or: [
                            { isReel: false },
                            { playlistId: { $exists: true, $nin: [null, ""] } }
                        ]
                    }
                },
                { $limit: 20 },
                ...getVideoLookupAndProjectStages(userObjectId)
            ]),

            // Search Playlists
            Playlist.find({
                isBanned: { $ne: true },
                showInFeed: { $ne: false },
                $or: [
                    { title: { $regex: trimmedKeyword, $options: "i" } },
                    { description: { $regex: trimmedKeyword, $options: "i" } }
                ]
            })
                .populate("userId", "name userName image isVerified")
                .limit(20),

            // Search Hashtags
            HashTag.find({
                hashTag: { $regex: trimmedKeyword, $options: "i" }
            })
                .limit(20)
    ]);

    const result = {
        users,
        reels,
        videos,
        playlists,
        hashtags
    };

    console.log("Full Search Result:", JSON.stringify(result, null, 2));

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

run();
