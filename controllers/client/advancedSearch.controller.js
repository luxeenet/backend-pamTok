const SearchHistory = require("../../models/searchHistory.model");
const User = require("../../models/user.model");
const Video = require("../../models/video.model");
const HashTag = require("../../models/hashTag.model");
const FollowerFollowing = require("../../models/followerFollowing.model");
const Playlist = require("../../models/playlist.model");
const mongoose = require("mongoose");

const sanitizePoll = (poll, activeUserId) => {
  if (!poll || !poll.options || poll.options.length === 0) return null;
  const totalVotes = poll.options.reduce((acc, opt) => acc + (opt.votes ? opt.votes.length : 0), 0);
  const options = poll.options.map(opt => ({
    _id: opt._id,
    optionText: opt.optionText,
    voteCount: opt.votes ? opt.votes.length : 0,
    userVoted: activeUserId && opt.votes ? opt.votes.some(v => v.toString() === activeUserId.toString()) : false
  }));
  return {
    question: poll.question,
    totalVotes,
    options
  };
};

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
            poll: 1,
            songId: 1,
            originalVideoId: 1,
            isOriginalSound: 1,
            playlistId: 1,
            coins: 1,
            createdAt: 1,
            date: { $ifNull: ["$date", "$createdAt"] },

            "userId._id": 1,
            "userId.name": 1,
            "userId.userName": 1,
            "userId.image": 1,
            "userId.isVerified": 1,

            viewCount: { $ifNull: ["$viewCount", 0] },
            likeCount: { $ifNull: ["$likeCount", 0] },
            commentCount: { $ifNull: ["$commentCount", 0] },
            isReel: {
              $cond: {
                if: { $in: ["$type", ["post", "poll", "text"]] },
                then: false,
                else: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] }
              }
            },
            feedType: { $ifNull: ["$type", "video"] },

            isLike: { $cond: { if: "$userLike", then: true, else: false } },
            isSaved: { $cond: { if: "$userSaved", then: true, else: false } },

            audioName: {
              $cond: {
                if: { $ne: ["$songId", null] },
                then: { $ifNull: ["$song.songTitle", "Music"] },
                else: {
                  $concat: [
                    "Original Sound - @",
                    {
                      $cond: {
                        if: { $ne: ["$originalVideoId", null] },
                        then: { $ifNull: ["$originalCreator.userName", "Unknown"] },
                        else: { $ifNull: ["$userId.userName", "Creator"] }
                      }
                    }
                  ]
                }
              }
            },
            audioArtist: {
              $cond: {
                if: { $ne: ["$songId", null] },
                then: { $ifNull: ["$song.singerName", "Unknown Artist"] },
                else: {
                  $cond: {
                    if: { $ne: ["$originalVideoId", null] },
                    then: { $ifNull: ["$originalCreator.userName", { $ifNull: ["$originalCreator.name", "Unknown"] }] },
                    else: { $ifNull: ["$userId.userName", { $ifNull: ["$userId.name", "Creator"] }] }
                  }
                }
              }
            },
            originalVideoUrl: "$originalVideo.videoUrl",
            songLink: "$song.songLink",
            songTitle: {
              $cond: {
                if: { $ne: ["$songId", null] },
                then: "$song.songTitle",
                else: {
                  $concat: [
                    "Original Sound - @",
                    {
                      $cond: {
                        if: { $ne: ["$originalVideoId", null] },
                        then: { $ifNull: ["$originalCreator.userName", "Unknown"] },
                        else: { $ifNull: ["$userId.userName", "Creator"] }
                      }
                    }
                  ]
                }
              }
            },
            singerName: {
              $cond: {
                if: { $ne: ["$songId", null] },
                then: "$song.singerName",
                else: {
                  $cond: {
                    if: { $ne: ["$originalVideoId", null] },
                    then: { $ifNull: ["$originalCreator.userName", "Unknown"] },
                    else: { $ifNull: ["$userId.userName", "Creator"] }
                  }
                }
              }
            },
            songImage: { $ifNull: ["$song.songImage", "$userId.image"] }
        }
    }
];

// Advanced unified search across users, reels, videos, playlists, and hashtags
exports.advancedSearch = async (req, res) => {
    try {
        const { userId, keyword } = req.query;

        if (!userId || !keyword) {
            return res.status(200).json({ status: false, message: "userId and keyword are required." });
        }

        const trimmedKeyword = keyword.trim();
        if (!trimmedKeyword) {
            return res.status(200).json({ status: false, message: "Keyword cannot be empty." });
        }

        const userObjectId = new mongoose.Types.ObjectId(userId);

        // 1. Check if user exists and is not blocked
        const currentUser = await User.findById(userObjectId);
        if (!currentUser) {
            return res.status(200).json({ status: false, message: "User not found." });
        }
        if (currentUser.isBlock) {
            return res.status(200).json({ status: false, message: "You are blocked by the admin." });
        }

        // 2. Perform parallel searches (including posts)
        const [users, reels, videos, posts, playlists, hashtags] = await Promise.all([
            // Search Users – sorted by followers so most relevant/popular come first
            User.find({
                _id: { $ne: userObjectId },
                isBlock: false,
                $or: [
                    { name: { $regex: trimmedKeyword, $options: "i" } },
                    { userName: { $regex: trimmedKeyword, $options: "i" } }
                ]
            })
                .select("name userName image isVerified isFake country followers")
                .sort({ followers: -1 })
                .limit(30),

            // Search Reels (Reel Video & Reel Carousel Image)
            Video.aggregate([
                {
                    $match: {
                        isBanned: { $ne: true },
                        showInFeed: { $ne: false },
                        isProcessing: { $ne: true },
                        isReel: true,
                        $or: [
                            { caption: { $regex: trimmedKeyword, $options: "i" } },
                            { hashTag: { $regex: trimmedKeyword, $options: "i" } },
                            { mentions: { $regex: trimmedKeyword, $options: "i" } }
                        ]
                    }
                },
                { $limit: 20 },
                ...getVideoLookupAndProjectStages(userObjectId)
            ]),

            // Search Videos (ONLY Playlist Videos & Individual Playlist Videos - must have playlistId)
            Video.aggregate([
                {
                    $match: {
                        isBanned: { $ne: true },
                        showInFeed: { $ne: false },
                        isProcessing: { $ne: true },
                        isReel: { $ne: true },
                        type: { $nin: ["post", "poll", "image_carousel", "text"] },
                        playlistId: { $exists: true, $nin: [null, ""] },
                        $or: [
                            { caption: { $regex: trimmedKeyword, $options: "i" } },
                            { hashTag: { $regex: trimmedKeyword, $options: "i" } },
                            { mentions: { $regex: trimmedKeyword, $options: "i" } }
                        ]
                    }
                },
                { $limit: 20 },
                ...getVideoLookupAndProjectStages(userObjectId)
            ]),

            // Search Posts (Post Video, Post Image Carousel, Post Text, Post Poll - EXCLUSIVELY post content types)
            Video.aggregate([
                {
                    $match: {
                        isBanned: { $ne: true },
                        showInFeed: { $ne: false },
                        isProcessing: { $ne: true },
                        isReel: { $ne: true },
                        type: { $in: ["post", "poll", "image_carousel", "text"] },
                        $and: [
                            {
                                $or: [
                                    { playlistId: null },
                                    { playlistId: "" },
                                    { playlistId: { $exists: false } }
                                ]
                            },
                            {
                                $or: [
                                    { caption: { $regex: trimmedKeyword, $options: "i" } },
                                    { hashTag: { $regex: trimmedKeyword, $options: "i" } },
                                    { mentions: { $regex: trimmedKeyword, $options: "i" } },
                                    { "poll.question": { $regex: trimmedKeyword, $options: "i" } },
                                    { "poll.options.optionText": { $regex: trimmedKeyword, $options: "i" } }
                                ]
                            }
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

        // 3. Check for following status for each user
        const userIds = users.map(user => user._id);
        const followingList = await FollowerFollowing.find({
            fromUserId: userObjectId,
            toUserId: { $in: userIds }
        }).select("toUserId");

        const followingIds = followingList.map(follow => follow.toUserId.toString());

        const lowerKeyword = trimmedKeyword.toLowerCase();

        const usersWithFollowStatus = users.map(user => {
            const userObj = user.toObject();
            userObj.isFollowing = followingIds.includes(userObj._id.toString());
            // Relevance score: 0=prefix match on userName, 1=prefix match on name, 2=contains
            const uname = (userObj.userName || "").toLowerCase();
            const uFullname = (userObj.name || "").toLowerCase();
            if (uname.startsWith(lowerKeyword)) {
                userObj._relevance = 0;
            } else if (uFullname.startsWith(lowerKeyword)) {
                userObj._relevance = 1;
            } else {
                userObj._relevance = 2;
            }
            return userObj;
        });

        // Sort: prefix matches first, then by follower count descending
        usersWithFollowStatus.sort((a, b) => {
            if (a._relevance !== b._relevance) return a._relevance - b._relevance;
            return (b.followers || 0) - (a.followers || 0);
        });

        // Trim to 20 after ranking
        const sortedUsers = usersWithFollowStatus.slice(0, 20);

        // 4. Map follow status for reels, videos, posts, and playlists
        const reelCreatorIds = reels.map(reel => reel.userId && reel.userId._id ? reel.userId._id.toString() : null).filter(id => id != null);
        const videoCreatorIds = videos.map(vid => vid.userId && vid.userId._id ? vid.userId._id.toString() : null).filter(id => id != null);
        const postCreatorIds = posts.map(pst => pst.userId && pst.userId._id ? pst.userId._id.toString() : null).filter(id => id != null);
        const playlistCreatorIds = playlists.map(p => {
            if (!p.userId) return null;
            return p.userId._id ? p.userId._id.toString() : p.userId.toString();
        }).filter(id => id != null);

        const allCreatorIds = [...reelCreatorIds, ...videoCreatorIds, ...postCreatorIds, ...playlistCreatorIds];

        const mediaFollowingList = await FollowerFollowing.find({
            fromUserId: userObjectId,
            toUserId: { $in: allCreatorIds }
        }).select("toUserId");
        const mediaFollowingIds = new Set(mediaFollowingList.map(follow => follow.toUserId.toString()));

        const reelsWithFollowStatus = reels.map(reel => ({
            ...reel,
            poll: sanitizePoll(reel.poll, userObjectId),
            isFollowing: reel.userId && reel.userId._id ? mediaFollowingIds.has(reel.userId._id.toString()) : false
        }));

        const videosWithFollowStatus = videos.map(vid => ({
            ...vid,
            poll: sanitizePoll(vid.poll, userObjectId),
            isFollowing: vid.userId && vid.userId._id ? mediaFollowingIds.has(vid.userId._id.toString()) : false
        }));

        const postsWithFollowStatus = posts.map(pst => ({
            ...pst,
            poll: sanitizePoll(pst.poll, userObjectId),
            isFollowing: pst.userId && pst.userId._id ? mediaFollowingIds.has(pst.userId._id.toString()) : false
        }));

        const playlistsWithFollowStatus = playlists.map(playlist => {
            const playlistObj = playlist.toObject();
            if (playlistObj.userId) {
                const userIdStr = playlistObj.userId._id ? playlistObj.userId._id.toString() : playlistObj.userId.toString();
                playlistObj.isFollowing = mediaFollowingIds.has(userIdStr);
            } else {
                playlistObj.isFollowing = false;
            }
            return playlistObj;
        });

        // 5. Save to Search History (Upsert to keep it at the top)
        await SearchHistory.findOneAndUpdate(
            { userId: userObjectId, keyword: trimmedKeyword },
            { keyword: trimmedKeyword, createdAt: new Date() },
            { upsert: true, new: true }
        );

        return res.status(200).json({
            status: true,
            message: "Search results fetched successfully.",
            data: {
                users: sortedUsers,
                reels: reelsWithFollowStatus,
                videos: videosWithFollowStatus,
                posts: postsWithFollowStatus,
                playlists: playlistsWithFollowStatus,
                hashtags
            }
        });

    } catch (error) {
        console.error("Advanced Search Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Get unified search history keywords
exports.getSearchHistory = async (req, res) => {
    try {
        const { userId } = req.query;

        if (!userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const history = await SearchHistory.find({
            userId: new mongoose.Types.ObjectId(userId),
            keyword: { $ne: null }
        })
            .select("keyword createdAt")
            .sort({ createdAt: -1 })
            .limit(20);

        return res.status(200).json({
            status: true,
            message: "Search history fetched successfully.",
            data: history
        });

    } catch (error) {
        console.error("Get Search History Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Clear all search history for a user (or single keyword if provided)
exports.clearSearchHistory = async (req, res) => {
    try {
        const { userId, keyword } = req.query;

        if (!userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        if (keyword) {
            await SearchHistory.deleteOne({
                userId: new mongoose.Types.ObjectId(userId),
                keyword: keyword
            });
            return res.status(200).json({
                status: true,
                message: "Search history item deleted successfully."
            });
        } else {
            await SearchHistory.deleteMany({
                userId: new mongoose.Types.ObjectId(userId)
            });
            return res.status(200).json({
                status: true,
                message: "Search history cleared successfully."
            });
        }

    } catch (error) {
        console.error("Clear Search History Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Autocomplete search suggestions
exports.getSuggestions = async (req, res) => {
    try {
        const { query } = req.query;
        if (!query || !query.trim()) {
            return res.status(200).json({ status: true, data: [] });
        }

        const trimmed = query.trim();
        const lowerTrimmed = trimmed.toLowerCase();

        // Query users, hashtags, and videos in parallel
        const [users, hashtags, videos] = await Promise.all([
            User.find({
                isBlock: false,
                $or: [
                    { name: { $regex: trimmed, $options: "i" } },
                    { userName: { $regex: trimmed, $options: "i" } }
                ]
            }).select("name userName").limit(10),

            HashTag.find({
                hashTag: { $regex: trimmed, $options: "i" }
            }).select("hashTag").sort({ postCount: -1 }).limit(10),

            Video.find({
                isBanned: { $ne: true },
                showInFeed: { $ne: false },
                isProcessing: { $ne: true },
                caption: { $regex: trimmed, $options: "i" }
            }).select("caption").limit(20)
        ]);

        // Categorized suggestion buckets for ranking
        const prefixSuggestions = [];   // query matches start of string
        const containsSuggestions = []; // query appears anywhere inside
        const seenLower = new Set();

        const addSuggestion = (text, isPrefixMatch) => {
            if (!text || typeof text !== "string") return;
            const cleaned = text.trim();
            if (!cleaned || cleaned.length < 2) return;
            const lowerKey = cleaned.toLowerCase();
            if (seenLower.has(lowerKey)) return;
            seenLower.add(lowerKey);
            if (isPrefixMatch) {
                prefixSuggestions.push(cleaned);
            } else {
                containsSuggestions.push(cleaned);
            }
        };

        // 1. Users – prefer userName first, then full name
        users.forEach(u => {
            if (u.userName) {
                const lower = u.userName.toLowerCase();
                addSuggestion(u.userName, lower.startsWith(lowerTrimmed));
            }
            if (u.name) {
                const lower = u.name.toLowerCase();
                addSuggestion(u.name, lower.startsWith(lowerTrimmed));
            }
        });

        // 2. Hashtags (full hashtag string with # prefix)
        hashtags.forEach(h => {
            if (h.hashTag) {
                const tag = h.hashTag.startsWith("#") ? h.hashTag : `#${h.hashTag}`;
                const lower = tag.toLowerCase();
                addSuggestion(tag, lower.startsWith(lowerTrimmed) || lower.startsWith(`#${lowerTrimmed}`));
            }
        });

        // 3. Video captions – extract meaningful phrases
        videos.forEach(v => {
            if (!v.caption) return;
            const caption = v.caption.trim();

            // If whole caption is short and matches – add it directly
            if (caption.length <= 60 && caption.toLowerCase().includes(lowerTrimmed)) {
                const lower = caption.toLowerCase();
                addSuggestion(caption, lower.startsWith(lowerTrimmed));
                return;
            }

            // Otherwise, extract multi-word phrase windows that contain the query
            // Split on newlines & punctuation to get natural segments
            const segments = caption.split(/[\n\r|•·]+/);
            segments.forEach(segment => {
                const seg = segment.trim();
                if (!seg.toLowerCase().includes(lowerTrimmed)) return;

                // Find the position of the match and extract a window of surrounding words
                const words = seg.split(/\s+/);
                for (let i = 0; i < words.length; i++) {
                    if (words[i].toLowerCase().includes(lowerTrimmed)) {
                        // Grab a phrase: 2 words before + match word + 2 words after
                        const start = Math.max(0, i - 1);
                        const end = Math.min(words.length, i + 4);
                        const phrase = words.slice(start, end).join(" ").replace(/[^\w\s#@]/g, "").trim();
                        if (phrase.length > 2) {
                            const lower = phrase.toLowerCase();
                            addSuggestion(phrase, lower.startsWith(lowerTrimmed));
                        }
                        break; // Only take one phrase per segment
                    }
                }
            });
        });

        // 4. Combine: prefix matches first, then contains matches – limit to 15
        const result = [...prefixSuggestions, ...containsSuggestions].slice(0, 15);

        return res.status(200).json({ status: true, data: result });
    } catch (error) {
        console.error("Get Suggestions Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Get "You May Like" trending or recommended items
exports.getYouMayLike = async (req, res) => {
    try {
        // Fetch a mix of popular hashtags, popular users, and trending video terms
        const [popularTags, popularUsers, popularVideos] = await Promise.all([
            HashTag.find().limit(5),
            User.find({ isBlock: false, isFake: false }).select("name userName image").limit(5),
            Video.find({ isBanned: { $ne: true }, showInFeed: { $ne: false }, isProcessing: { $ne: true } })
                .select("caption videoImage type")
                .sort({ viewCount: -1 })
                .limit(10)
        ]);

        const items = [];

        // Mix hashtags as tag items
        popularTags.forEach(tag => {
            items.push({
                type: "hashtag",
                title: tag.hashTag,
                subtitle: "Trending",
                image: tag.hashTagIcon || ""
            });
        });

        // Mix users
        popularUsers.forEach(user => {
            items.push({
                type: "user",
                title: user.userName || user.name,
                subtitle: "You may like",
                image: user.image || ""
            });
        });

        // Mix videos/posts as search suggestion keywords with thumbnails
        popularVideos.forEach(vid => {
            if (vid.caption) {
                items.push({
                    type: "keyword",
                    title: vid.caption.length > 25 ? vid.caption.substring(0, 25) + "..." : vid.caption,
                    subtitle: vid.type === "post" ? "Related to posts" : "Just watched",
                    image: vid.videoImage || ""
                });
            }
        });

        // Shuffle items array
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
        }

        return res.status(200).json({ status: true, data: items.slice(0, 10) });
    } catch (error) {
        console.error("Get You May Like Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

