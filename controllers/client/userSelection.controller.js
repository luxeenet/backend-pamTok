const User = require("../../models/user.model");
const FollowerFollowing = require("../../models/followerFollowing.model");
const mongoose = require("mongoose");

exports.getMentionableUsers = async (req, res) => {
    try {
        const { userId, searchQuery, page = 1, limit = 20 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        if (!userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const requester = await User.findById(userId);
        if (!requester) {
            return res.status(200).json({ status: false, message: "Requester not found." });
        }

        // 1. Get users the requester follows
        const followingRecs = await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId");

        // 2. Build search query
        let query = {
            _id: { $ne: new mongoose.Types.ObjectId(userId) },
            isBlock: { $ne: true },
            isFake: { $ne: true }
        };

        if (searchQuery) {
            query.$or = [
                { name: { $regex: searchQuery, $options: "i" } },
                { userName: { $regex: searchQuery, $options: "i" } }
            ];
        }

        console.log("getMentionableUsers query:", JSON.stringify(query));
        console.log("followingRecs count:", followingRecs.length);

        // 3. Aggregate to prioritize:
        // Priority 1: Following
        // Priority 2: Same Country
        // Priority 3: Others
        const users = await User.aggregate([
            { $match: query },
            {
                $addFields: {
                    isFollowing: { $in: ["$_id", followingRecs] },
                    isSameCountry: { $eq: ["$country", requester.country] }
                }
            },
            {
                $addFields: {
                    weight: {
                        $add: [
                            { $cond: [{ $eq: ["$isFollowing", true] }, 10, 0] },
                            { $cond: [{ $eq: ["$isSameCountry", true] }, 5, 0] }
                        ]
                    }
                }
            },
            { $sort: { weight: -1, followers: -1, createdAt: -1 } },
            { $skip: skip },
            { $limit: parseInt(limit) },
            {
                $project: {
                    name: 1,
                    userName: 1,
                    image: 1,
                    country: 1,
                    followers: 1,
                    isVerified: 1,
                    isFollowing: 1,
                    isSameCountry: 1
                }
            }
        ]);

        const totalCount = await User.countDocuments(query);

        console.log("getMentionableUsers found:", users.length, "Total matches:", totalCount);

        return res.status(200).json({
            status: true,
            message: "Users fetched successfully.",
            data: users,
            total: totalCount,
            page: parseInt(page),
            limit: parseInt(limit)
        });

    } catch (error) {
        console.error("Error in getMentionableUsers:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};
