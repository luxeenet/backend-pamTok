const User = require("../../models/user.model");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const VideoView = require("../../models/videoView.model");
const VideoReach = require("../../models/videoReach.model");
const ProfileView = require("../../models/profileView.model");
const FollowerFollowing = require("../../models/followerFollowing.model");
const LikeHistoryOfPostOrVideo = require("../../models/likeHistoryOfpostOrvideo.model");
const PostOrVideoComment = require("../../models/postOrvideoComment.model");
const mongoose = require("mongoose");
const dayjs = require("dayjs");

// Helper to get date ranges
const getDateRange = (type) => {
    let start;
    const end = dayjs().endOf("day");

    if (type === "weekly") {
        start = dayjs().subtract(7, "day").startOf("day");
    } else if (type === "monthly") {
        start = dayjs().subtract(30, "day").startOf("day");
    } else {
        // defaults to 7 days
        start = dayjs().subtract(7, "day").startOf("day");
    }
    return { start, end };
};

exports.getDashboardOverview = async (req, res) => {
    try {
        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const userId = new mongoose.Types.ObjectId(req.query.userId);

        const [user, totalVideoViews, totalReach, totalFollowers, totalLikes, totalComments] = await Promise.all([
            User.findById(userId).lean(),
            VideoView.countDocuments({ uploaderId: userId }),
            VideoReach.countDocuments({ uploaderId: userId }),
            FollowerFollowing.countDocuments({ toUserId: userId }),
            LikeHistoryOfPostOrVideo.countDocuments({ uploaderId: userId }),
            PostOrVideoComment.countDocuments({ uploaderId: userId }),
        ]);

        if (!user) {
            return res.status(200).json({ status: false, message: "User not found." });
        }

        return res.status(200).json({
            status: true,
            message: "Overview statistics retrieved.",
            data: {
                totalViews: totalVideoViews,
                totalReach: totalReach,
                totalFollowers: totalFollowers,
                totalEngagement: totalLikes + totalComments,
                totalLikes,
                totalComments,
                accountGrowth: user.followers, // Total current followers
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.getPerformanceTrends = async (req, res) => {
    try {
        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const userId = new mongoose.Types.ObjectId(req.query.userId);
        const type = req.query.type || "weekly"; // weekly, monthly
        const { start, end } = getDateRange(type);

        // Aggregation for Views trend
        const viewsTrend = await VideoView.aggregate([
            { $match: { uploaderId: userId, createdAt: { $gte: start.toDate(), $lte: end.toDate() } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ]);

        // Aggregation for Reach trend
        const reachTrend = await VideoReach.aggregate([
            { $match: { uploaderId: userId, createdAt: { $gte: start.toDate(), $lte: end.toDate() } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ]);

        // Aggregation for Profile Views
        const profileViewsTrend = await ProfileView.aggregate([
            { $match: { profileId: userId, createdAt: { $gte: start.toDate(), $lte: end.toDate() } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ]);

        // Aggregation for Follower Growth
        const followerGrowthTrend = await FollowerFollowing.aggregate([
            { $match: { toUserId: userId, createdAt: { $gte: start.toDate(), $lte: end.toDate() } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ]);

        // Fill missing dates with 0
        const fillMissingDates = (data, start, end) => {
            const result = [];
            let current = dayjs(start);
            while (current.isBefore(end) || current.isSame(end, "day")) {
                const dateStr = current.format("YYYY-MM-DD");
                const entry = data.find((d) => d._id === dateStr);
                result.push({ date: dateStr, count: entry ? entry.count : 0 });
                current = current.add(1, "day");
            }
            return result;
        };

        return res.status(200).json({
            status: true,
            message: "Performance trends retrieved.",
            data: {
                views: fillMissingDates(viewsTrend, start, end),
                reach: fillMissingDates(reachTrend, start, end),
                profileViews: fillMissingDates(profileViewsTrend, start, end),
                followers: fillMissingDates(followerGrowthTrend, start, end),
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.getTopContent = async (req, res) => {
    try {
        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const userId = new mongoose.Types.ObjectId(req.query.userId);

        // Get top videos by view count
        const topVideos = await Video.find({ userId: userId })
            .sort({ viewCount: -1 })
            .limit(5)
            .select("caption videoImage viewCount shareCount commentCount createdAt")
            .lean();

        // Supplement with Reach vs View ratio if possible
        const enrichedVideos = await Promise.all(topVideos.map(async (v) => {
            const reach = await VideoReach.countDocuments({ videoId: v._id });
            const views = await VideoView.countDocuments({ videoId: v._id });
            return {
                ...v,
                reach,
                conversionRate: reach > 0 ? ((views / reach) * 100).toFixed(2) : 0
            };
        }));

        return res.status(200).json({
            status: true,
            message: "Top content performance retrieved.",
            data: {
                videos: enrichedVideos,
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.getGeographyAnalytics = async (req, res) => {
    try {
        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const userId = new mongoose.Types.ObjectId(req.query.userId);

        // Aggregate by country from VideoViews
        const geographyDistribution = await VideoView.aggregate([
            { $match: { uploaderId: userId } },
            {
                $group: {
                    _id: "$country",
                    count: { $sum: 1 }
                }
            },
            { $project: { country: "$_id", count: 1, _id: 0 } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]);

        return res.status(200).json({
            status: true,
            message: "Geographical distribution retrieved.",
            data: geographyDistribution
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

