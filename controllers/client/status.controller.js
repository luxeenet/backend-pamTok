const UserStatus = require("../../models/userStatus.model");
const FollowerFollowing = require("../../models/followerFollowing.model");
const storageService = require("../../services/storage/StorageService");
const mongoose = require("mongoose");
const ModerationService = require("../../services/moderation.service");
const fs = require("fs");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");

const User = require("../../models/user.model");

// Create a new status
exports.createStatus = async (req, res) => {
    try {
        if (!req.body.userId || !req.body.type) {
            return res.status(200).json({ status: false, message: "userId and type are required." });
        }

        const { userId, type, text, content: bgColor } = req.body;
        const typeNum = Number(type);
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

        const userStatus = new UserStatus({
            userId: new mongoose.Types.ObjectId(userId),
            type: typeNum,
            text: text || "",
            content: "", // Will be updated
            thumbnail: "",
            expiresAt,
        });

        // 1. Text Moderation (if applicable)
        if (text) {
            const textMatches = ModerationService.moderateText(text);
            if (textMatches) {
                return res.status(200).json({
                    status: false,
                    message: "Story rejected due to inappropriate text content.",
                    moderation: textMatches
                });
            }
        }

        // Handle text-only story (type 1)
        if (typeNum === 1) {
            userStatus.content = bgColor || "#000000";
            userStatus.thumbnail = bgColor || "#000000";
            await userStatus.save();
            return res.status(200).json({
                status: true,
                message: "Status created successfully.",
                data: userStatus,
            });
        }

        // 2. Handle file upload for Image (2) or Video (3)
        if (req.files && (typeNum === 2 || typeNum === 3)) {
            const file = req.files.image ? req.files.image[0] :
                (req.files.video ? req.files.video[0] :
                    (req.files.videoImage ? req.files.videoImage[0] :
                        (req.files.videoUrl ? req.files.videoUrl[0] : null)));

            if (!file) {
                return res.status(200).json({ status: false, message: "Media file is required for this story type." });
            }

            // Save record with placeholder to return fast
            userStatus.content = "processing";
            await userStatus.save();

            // Return response immediately
            res.status(200).json({
                status: true,
                message: "Status is being uploaded and optimized.",
                data: userStatus,
            });

            // Start Background Optimization
            setImmediate(async () => {
                const originalPath = file.path;
                const timestamp = Date.now();
                const optimizedFileName = typeNum === 2 ? `storage/opt_${timestamp}.jpg` : `storage/opt_${timestamp}.mp4`;
                const thumbFileName = `storage/thumb_${timestamp}.jpg`;
                const optimizedPath = path.resolve(optimizedFileName);
                const thumbPath = path.resolve(thumbFileName);

                try {
                    // A. Visual Moderation FIRST
                    if (typeNum === 2) {
                        const isNSFW = await ModerationService.moderateImage(originalPath);
                        if (isNSFW) {
                            if (fs.existsSync(originalPath)) fs.unlinkSync(originalPath);
                            await UserStatus.findByIdAndDelete(userStatus._id);
                            return;
                        }

                        // Optimize Image: Resize to 720px max-width, ~50-60% quality
                        await new Promise((resolve, reject) => {
                            ffmpeg(originalPath)
                                .outputOptions(["-vf scale='min(720,iw)':-2", "-q:v 8"])
                                .on("end", resolve)
                                .on("error", reject)
                                .save(optimizedPath);
                        });
                    } else if (typeNum === 3) {
                        const isNSFW = await ModerationService.moderateVideo(originalPath);
                        if (isNSFW) {
                            if (fs.existsSync(originalPath)) fs.unlinkSync(originalPath);
                            await UserStatus.findByIdAndDelete(userStatus._id);
                            return;
                        }

                        // Optimize Video: 480p, Standard Bitrate (similar to Reels)
                        await new Promise((resolve, reject) => {
                            ffmpeg(originalPath)
                                .outputOptions([
                                    "-vcodec libx264",
                                    "-crf 28",
                                    "-preset fast",
                                    "-vf scale=-2:480",
                                    "-maxrate 850k",
                                    "-bufsize 1M",
                                    "-pix_fmt yuv420p",
                                    "-movflags +faststart"
                                ])
                                .audioCodec("aac")
                                .audioBitrate("64k")
                                .on("end", resolve)
                                .on("error", reject)
                                .save(optimizedPath);
                        });

                        // Generate Thumbnail from optimized video
                        await new Promise((resolve, reject) => {
                            ffmpeg(optimizedPath)
                                .screenshots({
                                    timestamps: [1],
                                    filename: path.basename(thumbPath),
                                    folder: path.dirname(thumbPath),
                                    size: '480x?'
                                })
                                .on("end", resolve)
                                .on("error", reject);
                        });
                    }

                    // B. Upload Optimized Files
                    const folder = typeNum === 2 ? "status/images" : "status/videos";
                    const result = await storageService.uploadFile({ path: optimizedPath, filename: path.basename(optimizedFileName), mimetype: typeNum === 2 ? "image/jpeg" : "video/mp4" }, folder);
                    userStatus.content = result.url;

                    if (typeNum === 3 && fs.existsSync(thumbPath)) {
                        const thumbResult = await storageService.uploadFile({ path: thumbPath, filename: path.basename(thumbFileName), mimetype: "image/jpeg" }, "status/thumbnails");
                        userStatus.thumbnail = thumbResult.url;
                    } else if (typeNum === 2) {
                        userStatus.thumbnail = result.url;
                    }

                    await userStatus.save();

                    // C. Cleanup Local Files
                    [originalPath, optimizedPath, thumbPath].forEach(p => {
                        if (fs.existsSync(p)) fs.unlinkSync(p);
                    });

                } catch (err) {
                    console.error("[Status Optimization Error]:", err);
                    // Cleanup on error
                    [originalPath, optimizedPath, thumbPath].forEach(p => {
                        if (fs.existsSync(p)) fs.unlinkSync(p);
                    });
                }
            });
        } else {
            return res.status(200).json({ status: false, message: "Invalid type or missing files." });
        }
    } catch (error) {
        console.log("CreateStatus Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Get statuses of followed users
exports.getFollowedStatuses = async (req, res) => {
    try {
        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const userId = new mongoose.Types.ObjectId(req.query.userId);

        // 1. Find all users that this user is following
        const following = await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId");

        // Include the user's own status as well
        const userIdsToShow = [...following, userId];

        // 2. Fetch active statuses for these users
        const statuses = await UserStatus.find({
            userId: { $in: userIdsToShow },
            expiresAt: { $gt: new Date() }
        })
            .populate("userId", "name userName image")
            .sort({ createdAt: -1 })
            .lean();

        // 3. Group by user for WhatsApp-like UI and identify login user's status
        const groupedStatuses = statuses.reduce((acc, status) => {
            const uId = status.userId._id.toString();
            if (!acc[uId]) {
                acc[uId] = {
                    user: status.userId,
                    stories: [],
                    thumbnail: "" // To be populated
                };
            }
            
            // Format status item with likes info
            const formattedStatus = {
                ...status,
                likeCount: status.likes ? status.likes.length : 0,
                isLiked: status.likes ? status.likes.some(id => id.toString() === userId.toString()) : false,
            };
            
            acc[uId].stories.push(formattedStatus);
            return acc;
        }, {});

        const loginUserIdStr = userId.toString();
        let loginUserStatus = null;
        const followedStatuses = [];

        Object.values(groupedStatuses).forEach((group) => {
            // Pre-calculate group thumbnail using the most recent story (first in list due to sort)
            const latestStory = group.stories[0];
            if (latestStory) {
                group.thumbnail = latestStory.thumbnail || latestStory.content;
            }

            if (group.user._id.toString() === loginUserIdStr) {
                loginUserStatus = group;
            } else {
                followedStatuses.push(group);
            }
        });

        if (loginUserStatus) {
            loginUserStatus.hasStatus = true;
        }

        return res.status(200).json({
            status: true,
            message: "Statuses retrieved successfully.",
            data: {
                loginUserStatus,
                followedStatuses,
            },
        });
    } catch (error) {
        console.log("GetStatuses Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Mark a status as viewed
exports.viewStatus = async (req, res) => {
    try {
        const { statusId, userId } = req.body;
        if (!statusId || !userId) {
            return res.status(200).json({ status: false, message: "statusId and userId are required." });
        }

        await UserStatus.findByIdAndUpdate(statusId, {
            $addToSet: { viewers: new mongoose.Types.ObjectId(userId) }
        });

        return res.status(200).json({ status: true, message: "Status viewed." });
    } catch (error) {
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Like / unlike a status
exports.likeStatus = async (req, res) => {
    try {
        const { statusId, userId } = req.body;
        if (!statusId || !userId) {
            return res.status(200).json({ status: false, message: "statusId and userId are required." });
        }

        const status = await UserStatus.findById(statusId).populate("userId");
        if (!status) {
            return res.status(200).json({ status: false, message: "Status not found." });
        }

        const userObjId = new mongoose.Types.ObjectId(userId);
        const hasLiked = status.likes.includes(userObjId);

        if (hasLiked) {
            status.likes.pull(userObjId);
        } else {
            status.likes.addToSet(userObjId);
        }

        await status.save();

        // Send push notification if liked
        if (!hasLiked && status.userId && status.userId.toString() !== userId.toString()) {
            const likingUser = await User.findById(userId);
            if (likingUser && status.userId.fcmToken) {
                const { sendNotification } = require("../../util/notificationHelper");
                sendNotification({
                    userId: status.userId._id,
                    title: "Story Liked ❤️",
                    body: `${likingUser.name} liked your status/story!`,
                    type: "STORY_LIKE",
                    contentId: statusId,
                    senderId: userId,
                    senderName: likingUser.name,
                    senderImage: likingUser.image || "",
                    fcmToken: status.userId.fcmToken,
                });
            }
        }

        return res.status(200).json({
            status: true,
            message: hasLiked ? "Status unliked." : "Status liked.",
            isLiked: !hasLiked,
            likeCount: status.likes.length,
        });
    } catch (error) {
        console.error("LikeStatus Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

exports.deleteStatus = async (req, res) => {
    try {
        const { statusId, userId } = req.query;
        if (!statusId || !userId) {
            return res.status(200).json({ status: false, message: "statusId and userId are required." });
        }

        const status = await UserStatus.findOne({ _id: statusId, userId: userId });
        if (!status) {
            return res.status(200).json({ status: false, message: "Status not found or you're not authorized to delete it." });
        }

        // Delete files from storage
        if (status.type === 2 || status.type === 3) {
            if (status.content && status.content.startsWith("http")) {
                await storageService.deleteFile(status.content);
            }
            if (status.thumbnail && status.thumbnail.startsWith("http")) {
                await storageService.deleteFile(status.thumbnail);
            }
        }

        await UserStatus.findByIdAndDelete(statusId);

        return res.status(200).json({ status: true, message: "Status deleted successfully." });
    } catch (error) {
        console.log("DeleteStatus Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /status/getAlgorithmic
// Returns active statuses scored by recency + view count (NOT follow-based).
// Query params: userId (required), page (default 1), limit (default 20)
// ─────────────────────────────────────────────────────────────────────────────
exports.getAlgorithmicStatuses = async (req, res) => {
    try {
        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const loginUserId = new mongoose.Types.ObjectId(req.query.userId);
        const page  = Math.max(1, parseInt(req.query.page  || "1", 10));
        const limit = Math.max(1, Math.min(50, parseInt(req.query.limit || "20", 10)));
        const skip  = (page - 1) * limit;

        const now = new Date();

        // ── 1. Fetch all non-expired statuses (excl. own) ──────────────────
        const rawStatuses = await UserStatus.find({
            userId:    { $ne: loginUserId },
            expiresAt: { $gt: now },
            // Exclude "processing" placeholders
            content:   { $nin: ["processing", ""] },
        })
        .populate("userId", "name userName image isBlock")
        .lean();

        // ── 2. Filter out blocked users ────────────────────────────────────
        const filtered = rawStatuses.filter(s => {
            if (!s.userId) return false;
            if (s.userId.isBlock) return false;
            return true;
        });

        // ── 3. Group by userId ─────────────────────────────────────────────
        const groupMap = {};
        for (const s of filtered) {
            const uid = s.userId._id.toString();
            if (!groupMap[uid]) {
                groupMap[uid] = {
                    userId:     uid,
                    user:       {
                        _id:      s.userId._id,
                        name:     s.userId.name,
                        userName: s.userId.userName,
                        image:    s.userId.image,
                    },
                    stories:    [],
                    thumbnail:  "",
                    storyCount: 0,
                    // Scoring accumulators
                    _totalViews: 0,
                    _latestTs:   0,
                };
            }
            // Format status item with likes info
            const formattedStatus = {
                ...s,
                likeCount: s.likes ? s.likes.length : 0,
                isLiked: s.likes ? s.likes.some(id => id.toString() === loginUserId.toString()) : false,
            };

            groupMap[uid].stories.push(formattedStatus);
            groupMap[uid]._totalViews += (Array.isArray(s.viewers) ? s.viewers.length : 0);
            const ts = new Date(s.createdAt).getTime();
            if (ts > groupMap[uid]._latestTs) {
                groupMap[uid]._latestTs   = ts;
                groupMap[uid].thumbnail   = s.thumbnail || s.content || "";
            }
        }

        // ── 4. Score & sort ────────────────────────────────────────────────
        // score = recency_weight * 0.7 + engagement_weight * 0.3
        // recency is normalised: 1 = just posted, 0 = 24 h old
        const maxAge = 24 * 60 * 60 * 1000; // 24 h in ms
        const nowMs  = now.getTime();

        const groups = Object.values(groupMap).map(g => {
            const recency    = Math.max(0, 1 - (nowMs - g._latestTs) / maxAge);
            const engagement = Math.min(g._totalViews / 100, 1); // cap at 100 views → 1.0
            g.score          = recency * 0.7 + engagement * 0.3;
            g.storyCount     = g.stories.length;
            // Sort stories newest-first within the group
            g.stories.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            // Clean accumulators
            delete g._totalViews;
            delete g._latestTs;
            return g;
        });

        groups.sort((a, b) => b.score - a.score);
        groups.forEach(g => delete g.score);

        // ── 5. Paginate ────────────────────────────────────────────────────
        const total   = groups.length;
        const paged   = groups.slice(skip, skip + limit);
        const hasMore = skip + limit < total;

        return res.status(200).json({
            status:  true,
            message: "Algorithmic statuses retrieved successfully.",
            data:    paged,
            hasMore,
            nextPage: hasMore ? page + 1 : null,
            total,
        });

    } catch (error) {
        console.error("GetAlgorithmicStatuses Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Get list of users who viewed a specific status
exports.getStatusViewers = async (req, res) => {
    try {
        const { statusId } = req.query;
        if (!statusId || !mongoose.Types.ObjectId.isValid(statusId)) {
            return res.status(200).json({ status: false, message: "Valid statusId is required." });
        }

        const userStatus = await UserStatus.findById(statusId)
            .populate("viewers", "_id name userName image isVerified isBlueTik bio")
            .lean();

        if (!userStatus) {
            return res.status(200).json({ status: false, message: "Status not found." });
        }

        return res.status(200).json({
            status: true,
            message: "Status viewers retrieved successfully.",
            data: userStatus.viewers || [],
            total: (userStatus.viewers || []).length,
        });
    } catch (error) {
        console.error("GetStatusViewers Error:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

