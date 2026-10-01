const User = require("../models/user.model");
const Video = require("../models/video.model");
const LikeHistoryOfPostOrVideo = require("../models/likeHistoryOfpostOrvideo.model");
const FollowerFollowing = require("../models/followerFollowing.model");
const SleepCreator = require("../models/sleepCreator.model");
const mongoose = require("mongoose");

/**
 * Get profile recommendations for a user.
 * @param {String} userId - Current user ID
 * @param {Array} followingList - List of user IDs the current user follows
 * @param {Number} limit - Max recommendations to return
 * @param {Object} coords - { lat, long } for proximity search
 */
/**
 * Get profile recommendations candidate list for a user.
 * This is now the internal engine that collects all potential candidates.
 */
async function getRecommendationCandidates(userId, followingList, coords = null) {
    try {
        const userObjectId = new mongoose.Types.ObjectId(userId);
        const followingObjectIds = followingList.map(id => new mongoose.Types.ObjectId(id));

        // 1. Fetch Current User & Slept Creators for Context
        const [currentUser, sleptCreatorsList] = await Promise.all([
            User.findById(userObjectId).lean(),
            SleepCreator.find({ userId: userObjectId }).distinct("creatorId")
        ]);
        if (!currentUser) return [];

        const sleptCreatorStrings = sleptCreatorsList.map(id => id.toString());
        const seenUserIds = new Set([userId, ...followingList.map(id => id.toString()), ...sleptCreatorStrings]);
        const candidatesMap = new Map(); // userId string -> { id, description, priority }

        // --- PATH 0: Interaction Overlap (YOU interacted with THEM) ---
        const userLiked = await LikeHistoryOfPostOrVideo.aggregate([
            { $match: { userId: userObjectId, uploaderId: { $nin: [userObjectId, ...followingObjectIds] } } },
            { $group: { _id: "$uploaderId", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 15 } // Increased pool
        ]);

        for (const item of userLiked) {
            const sid = item._id.toString();
            if (!seenUserIds.has(sid)) {
                candidatesMap.set(sid, {
                    id: item._id,
                    description: "You liked their Reel.",
                    priority: 4
                });
            }
        }

        // --- PATH 1: Interaction Overlap (THEY interacted with YOU) ---
        const interactors = await LikeHistoryOfPostOrVideo.aggregate([
            { $match: { uploaderId: userObjectId, userId: { $nin: [userObjectId, ...followingObjectIds] } } },
            { $group: { _id: "$userId", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 15 }
        ]);

        for (const item of interactors) {
            const sid = item._id.toString();
            if (!seenUserIds.has(sid)) {
                if (!candidatesMap.has(sid)) {
                    candidatesMap.set(sid, {
                        id: item._id,
                        description: "They liked your Reel recently.",
                        priority: 3
                    });
                }
            }
        }

        // --- PATH 2: Proximity Match (Geospatial) ---
        if (coords && coords.lat && coords.long) {
            const nearbyUsers = await User.find({
                location: {
                    $near: {
                        $geometry: { type: "Point", coordinates: [parseFloat(coords.long), parseFloat(coords.lat)] },
                        $maxDistance: 100000 // 100km pool
                    }
                },
                _id: { $nin: Array.from(seenUserIds).map(id => new mongoose.Types.ObjectId(id)) },
                isBlock: false,
                isFake: false
            }).limit(20);

            for (const user of nearbyUsers) {
                const sid = user._id.toString();
                if (!candidatesMap.has(sid)) {
                    candidatesMap.set(sid, {
                        id: user._id,
                        description: "Recommended because they are near you.",
                        priority: 2
                    });
                }
            }
        }

        // --- PATH 3: Interest & Country Match ---
        const matchCriteria = {
            _id: { $nin: Array.from(seenUserIds).map(id => new mongoose.Types.ObjectId(id)) },
            isBlock: false,
            isFake: false
        };

        if (currentUser.country) {
            matchCriteria.country = { $regex: new RegExp(currentUser.country, "i") };
        }

        const countryMatches = await User.find(matchCriteria).limit(20);

        for (const user of countryMatches) {
            const sid = user._id.toString();
            if (!candidatesMap.has(sid)) {
                candidatesMap.set(sid, {
                    id: user._id,
                    description: `Recommended from ${currentUser.country || "your region"}.`,
                    priority: 1
                });
            }
        }

        // Convert Map to Array
        const candidates = Array.from(candidatesMap.values());

        // Shuffle Candidates
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        return candidates;
    } catch (error) {
        console.error("Error in getRecommendationCandidates:", error);
        return [];
    }
}

/**
 * Get profile recommendations for a user (Standard Limit version for feed injection)
 */
exports.getProfileRecommendations = async (userId, followingList, limit = 2, coords = null) => {
    try {
        const candidates = await getRecommendationCandidates(userId, followingList, coords);
        if (candidates.length === 0) return [];

        const recommendations = [];
        for (const candidate of candidates) {
            if (recommendations.length >= limit) break;
            const formatted = await fetchAndFormatProfile(candidate.id, candidate.description);
            if (formatted) {
                recommendations.push(formatted);
            }
        }

        return recommendations;
    } catch (error) {
        console.error("Error in getProfileRecommendations:", error);
        return [];
    }
};

/**
 * Get paginated profile recommendations for the horizontal list "load more"
 */
exports.getPaginatedRecommendations = async (userId, followingList, page = 1, limit = 10, coords = null) => {
    try {
        const candidates = await getRecommendationCandidates(userId, followingList, coords);
        if (candidates.length === 0) return { recommendations: [], total: 0 };

        const startIndex = (page - 1) * limit;
        const paginatedCandidates = candidates.slice(startIndex, startIndex + limit);

        const recommendations = [];
        for (const candidate of paginatedCandidates) {
            const formatted = await fetchAndFormatProfile(candidate.id, candidate.description);
            if (formatted) {
                recommendations.push(formatted);
            }
        }

        return {
            recommendations,
            total: candidates.length,
            hasMore: startIndex + limit < candidates.length
        };
    } catch (error) {
        console.error("Error in getPaginatedRecommendations:", error);
        return { recommendations: [], total: 0, hasMore: false };
    }
};

/**
 * Helper to fetch full profile profile stats and format response
 */
async function fetchAndFormatProfile(targetUserId, description) {
    try {
        const user = await User.findById(targetUserId).lean();
        if (!user) return null;

        // Aggregate stats
        const [likesAgg, battlesCount] = await Promise.all([
            Video.aggregate([
                { $match: { userId: targetUserId, isBanned: false } },
                { $group: { _id: null, totalLikes: { $sum: "$likeCount" } } }
            ]),
            Video.countDocuments({ userId: targetUserId, isReelBattle: true, isBanned: false })
        ]);

        const totalLikes = likesAgg.length > 0 ? likesAgg[0].totalLikes : 0;

        return {
            _id: user._id, // Use profile ID for uniqueness in feed
            isProfileRecommendation: true,
            userId: user._id,
            name: user.name,
            userName: user.userName,
            userImage: user.image || "storage/male.png",
            followers: user.followers || 0,
            likes: totalLikes,
            battles: battlesCount,
            description: description,
            isFollowing: false // Standard default since we filtered follows out
        };
    } catch (error) {
        console.error("Error formatting profile profile:", error);
        return null;
    }
}
