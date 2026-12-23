const Video = require("../../models/video.model");
const BattleVote = require("../../models/battleVote.model");
const User = require("../../models/user.model");
const History = require("../../models/history.model");
const { HISTORY_TYPE } = require("../../types/constant");
const Notification = require("../../models/notification.model");
const { generateHistoryUniqueId } = require("../../util/generateHistoryUniqueId");
const { sendNotification } = require("../../util/notificationHelper");
const storageService = require("../../services/storage/StorageService");
const BunnyStreamService = require("../../services/bunnyStream.service");
const dayjs = require("dayjs");
const mongoose = require("mongoose");
const ffmpeg = require("fluent-ffmpeg");
const path = require("path");
const fs = require("fs");
const AIClassificationService = require("../../services/aiClassification.service");
const VideoProcessingService = require("../../services/videoProcessing.service");
const { deleteFiles } = require("../../util/deletefile");


// Reusable functions
const runOptimization = (input, output, height, maxRate) => {
    return new Promise((resolve, reject) => {
        ffmpeg(input)
            .outputOptions([
                "-vcodec libx264",
                "-crf 28",
                "-preset fast",
                `-vf scale=-2:${height}`,
                `-maxrate ${maxRate}`,
                "-bufsize 1M",
                "-pix_fmt yuv420p",
                "-movflags +faststart"
            ])
            .audioCodec("aac")
            .audioBitrate("64k")
            .on("end", () => resolve())
            .on("error", (err) => reject(err))
            .save(output);
    });
};

const generateThumbnail = (input, output) => {
    return new Promise((resolve, reject) => {
        ffmpeg(input)
            .outputOptions([
                "-ss 0.5",     // Seek to 0.5s to avoid initial black/blank frames
                "-vframes 1"   // Extract exactly 1 frame
            ])
            .on("end", () => resolve())
            .on("error", (err) => reject(err))
            .save(output);
    });
};

exports.acceptBattle = async (req, res, next) => {
    try {
        if (!req.query.userId || !req.query.videoId) {
            if (req.files) deleteFiles(req.files);
            return res.status(200).json({ status: false, message: "userId and videoId are required." });
        }

        if (!req.files || !req.files.videoUrl) {
            if (req.files) deleteFiles(req.files);
            return res.status(200).json({ status: false, message: "Video is required to accept battle." });
        }

        const { userId, videoId } = req.query;

        const [user, video] = await Promise.all([
            User.findById(userId),
            Video.findById(videoId)
        ]);

        if (!user || user.isBlock) {
            return res.status(200).json({ status: false, message: "User not found or blocked." });
        }

        if (!video || !video.isReelBattle || video.battleStatus !== "waiting") {
            return res.status(200).json({ status: false, message: "Video is not a waiting Reel Battle." });
        }

        // specific 1v1 check
        if (video.battleType === "1v1" && String(video.challengerId) !== String(userId)) {
            return res.status(200).json({ status: false, message: "You are not the designated challenger for this battle." });
        }

        // A creator can never accept their own challenge
        if (String(video.userId) === String(userId)) {
            if (req.files) deleteFiles(req.files);
            return res.status(200).json({ status: false, message: "You cannot accept your own challenge." });
        }

        if (video.wagerCoins && video.wagerCoins > 0) {
            if (user.coin < video.wagerCoins) {
                if (req.files) deleteFiles(req.files);
                return res.status(200).json({
                    status: false,
                    message: "Insufficient coins to match this challenge. Please recharge your wallet.",
                    rechargeRequired: true
                });
            }
            user.coin -= video.wagerCoins;
            await user.save();
        }

        // Set immediate info
        video.battleStatus = "active";
        const durationHours = video.battleDurationHours || 24;
        video.battleEndTime = new Date(Date.now() + durationHours * 60 * 60 * 1000);
        video.challengerId = user._id; // Ensure for Open battles
        video.challengerCaption = req.body.caption || "";
        video.challengerVideoUrl = ""; // Placeholder

        await video.save();

        res.status(200).json({
            status: true,
            message: "Battle accepted! Video is being processed.",
            data: video
        });

        // --- BACKGROUND PROCESSING ---
        const protocol = req.headers["x-forwarded-proto"] || req.protocol;
        const apiBaseUrl = (protocol === "http" ? "https" : protocol) + "://" + req.get("host");
        setImmediate(async () => {
            const originalVideoPath = req.files.videoUrl[0].path;
            const timestamp = Date.now();

            const fileNameThumb = `storage/challenger_thumb_${timestamp}.jpg`;
            const thumbPath = path.resolve(fileNameThumb);

            VideoProcessingService.emitProgress(user._id, video._id, "processing", 10, "Uploading & generating thumbnail...");

            try {
                if (req?.files?.videoImage) {
                    const uploadResult = await storageService.uploadFile(req.files.videoImage[0], "videos/images");
                    if (process.env.STORAGE_DRIVER === "r2") {
                        video.challengerVideoImage = storageService.getOptimizedImageUrl(uploadResult.key, { width: 720, quality: 75 });
                    } else {
                        video.challengerVideoImage = uploadResult.url;
                    }
                } else {
                    await generateThumbnail(originalVideoPath, thumbPath);
                    const uploadResult = await storageService.uploadFile({
                        path: thumbPath,
                        filename: path.basename(thumbPath),
                        mimetype: "image/jpeg"
                    }, "videos/images");
                    if (process.env.STORAGE_DRIVER === "r2") {
                        video.challengerVideoImage = storageService.getOptimizedImageUrl(uploadResult.key, { width: 720, quality: 75 });
                    } else {
                        video.challengerVideoImage = uploadResult.url;
                    }
                }
                if (BunnyStreamService.isConfigured()) {
                    const bunny = await BunnyStreamService.uploadVideo(
                        originalVideoPath,
                        video.challengerCaption || `PamTok_Battle_${video._id}`
                    );
                    video.challengerVideoUrl = bunny.hlsUrl;
                    video.challengerVideoUrlMedium = bunny.hlsUrl;
                    video.challengerVideoUrlLow = bunny.hlsUrl;
                    if (!video.challengerVideoImage) {
                        video.challengerVideoImage = bunny.thumbnailUrl;
                    }
                } else {
                    const videoUpload = await storageService.uploadFile(
                        {
                            path: originalVideoPath,
                            filename: path.basename(originalVideoPath),
                            mimetype: req.files.videoUrl[0].mimetype || "video/mp4",
                        },
                        "videos/urls"
                    );
                    video.challengerVideoUrl = videoUpload.url;
                    video.challengerVideoUrlMedium = videoUpload.url;
                    video.challengerVideoUrlLow = videoUpload.url;
                }

                await video.save();

                // Create Agora RTC Live Battle session for Real-Time Streaming
                const agoraHelper = require("../../util/agoraHelper");
                const { RtcRole } = require("agora-access-token");
                const liveChannelName = `liveBattle_${video._id}`;

                video.isLiveBattle = true;
                video.liveChannelName = liveChannelName;
                video.creatorAgoraToken = agoraHelper.generateRtcToken(liveChannelName, RtcRole.PUBLISHER, 0);
                video.challengerAgoraToken = agoraHelper.generateRtcToken(liveChannelName, RtcRole.PUBLISHER, 0);
                video.battleStatus = "active";
                video.battleEndTime = dayjs().add(video.battleDurationHours || 24, "hour").toDate();

                if (BunnyStreamService.isConfigured()) {
                    const bunny = await BunnyStreamService.uploadVideo(
                        originalVideoPath,
                        video.challengerCaption || `PamTok_Battle_${video._id}`
                    );
                    video.challengerVideoUrl = bunny.hlsUrl;
                    video.challengerVideoUrlMedium = bunny.hlsUrl;
                    video.challengerVideoUrlLow = bunny.hlsUrl;
                    if (!video.challengerVideoImage) {
                        video.challengerVideoImage = bunny.thumbnailUrl;
                    }
                } else {
                    const videoUpload = await storageService.uploadFile(
                        {
                            path: originalVideoPath,
                            filename: path.basename(originalVideoPath),
                            mimetype: req.files.videoUrl[0].mimetype || "video/mp4",
                        },
                        "videos/urls"
                    );
                    video.challengerVideoUrl = videoUpload.url;
                    video.challengerVideoUrlMedium = videoUpload.url;
                    video.challengerVideoUrlLow = videoUpload.url;
                }

                await video.save();

                // Broadcast real-time Socket event to all viewers in the room
                if (global.io) {
                    global.io.emit("liveBattleStarted", {
                        battleId: video._id.toString(),
                        liveChannelName,
                        creatorId: video.userId,
                        challengerId: video.challengerId,
                        creatorToken: video.creatorAgoraToken,
                        challengerToken: video.challengerAgoraToken,
                        agoraAppId: process.env.AGORA_APP_ID || "",
                    });
                }

                const creator = await User.findById(video.userId);
                if (creator && creator.fcmToken) {
                    sendNotification({
                        userId: creator._id,
                        title: "Challenge Accepted! ⚔️",
                        body: `${user.name} accepted your Reel Battle. Let the voting begin!`,
                        type: "REEL_BATTLE_ACCEPTED",
                        contentId: video._id.toString(),
                        senderId: user._id,
                        senderName: user.name,
                        senderImage: user.image || "",
                        image: video.videoImage || "",
                        ownerId: video.userId,
                        fcmToken: creator.fcmToken,
                    });
                }

                // Clean up temporary local files
                [thumbPath, originalVideoPath].forEach(p => {
                    if (fs.existsSync(p)) fs.unlinkSync(p);
                });

            } catch (err) {
                console.error("[Challenger HLS Processing Error]:", err);
                VideoProcessingService.emitProgress(user._id, video._id, "failed", 0, "Challenge video processing failed.");
            }
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.ignoreBattle = async (req, res, next) => {
    try {
        if (!req.query.userId || !req.query.videoId) {
            return res.status(200).json({ status: false, message: "userId and videoId are required." });
        }

        const { userId, videoId } = req.query;

        const video = await Video.findById(videoId);

        if (!video || !video.isReelBattle || video.battleStatus !== "waiting" || String(video.challengerId) !== String(userId)) {
            return res.status(200).json({ status: false, message: "Invalid action." });
        }

        video.battleStatus = "ignored";
        await video.save();

        // Notify creator
        const creator = await User.findById(video.userId);
        const user = await User.findById(userId);
        if (creator && creator.fcmToken) {
            sendNotification({
                userId: creator._id,
                title: "Challenge Ignored",
                body: `${user.name} declined your Reel Battle Challenge.`,
                type: "REEL_BATTLE",
                contentId: video._id.toString(),
                senderId: user._id,
                senderName: user.name,
                senderImage: user.image || "",
                ownerId: video.userId,
                fcmToken: creator.fcmToken,
            });
        }

        return res.status(200).json({ status: true, message: "Battle ignored successfully." });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.getPendingChallenges = async (req, res, next) => {
    try {
        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "userId is required." });
        }

        const videos = await Video.find({
            isReelBattle: true,
            battleType: "1v1",
            battleStatus: "waiting",
            challengerId: new mongoose.Types.ObjectId(req.query.userId)
        }).select("-hlsEncryptionKey -challengerHlsEncryptionKey -creatorAgoraToken -challengerAgoraToken")
          .populate("userId", "name userName image isVerified").sort({ createdAt: -1 }).lean();

        return res.status(200).json({ status: true, message: "Pending challenges fetched.", data: videos.map((v) => toClientBattle(v)) });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.voteBattle = async (req, res, next) => {
    try {
        const userId = req.query.userId || req.body.userId;
        const videoId = req.body.videoId || req.query.videoId;
        const votedFor = req.body.votedFor || req.query.votedFor;

        if (!userId || !videoId || !votedFor) {
            return res.status(200).json({ status: false, message: "Missing required fields." });
        }

        if (!["creator", "challenger"].includes(votedFor)) {
            return res.status(200).json({ status: false, message: "Invalid votedFor value." });
        }

        const user = await User.findById(userId);
        if (!user || user.isBlock) {
            return res.status(200).json({ status: false, message: "User not found or blocked." });
        }

        // Account Age Check (> 24h)
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        if (user.createdAt > twentyFourHoursAgo) {
            return res.status(200).json({ status: false, message: "Account must be older than 24 hours to vote." });
        }

        const video = await Video.findById(videoId);
        if (!video || !video.isReelBattle || video.battleStatus !== "active") {
            return res.status(200).json({ status: false, message: "Invalid or inactive battle." });
        }

        // Server-authoritative deadline enforcement
        if (video.battleEndTime && new Date(video.battleEndTime) <= new Date()) {
            return res.status(200).json({ status: false, message: "Voting has closed for this battle." });
        }

        // Prevent self-voting by either competitor
        if (String(video.userId) === String(userId) || String(video.challengerId) === String(userId)) {
            return res.status(200).json({ status: false, message: "Participants cannot vote in their own battle." });
        }

        const updateField = votedFor === "creator" ? "creatorVotes" : "challengerVotes";
        const targetUserId = votedFor === "creator" ? video.userId : video.challengerId;
        const opponentUserId = votedFor === "creator" ? video.challengerId : video.userId;

        // Check Shield BEFORE consuming the user's unique vote slot
        if (video.shieldEndTime && video.shieldEndTime > Date.now() && String(video.shieldUserId) === String(opponentUserId)) {
            return res.status(200).json({ status: false, message: "Opponent's vote count is protected by a Shield!" });
        }

        // Save vote to BattleVote schema (enforces unique [userId, videoId])
        try {
            const vote = new BattleVote({ videoId, userId, votedFor });
            await vote.save();
        } catch (err) {
            if (err.code === 11000) {
                return res.status(200).json({ status: false, message: "You have already voted on this battle." });
            }
            throw err;
        }

        // Apply Double Damage: If target has double damage, increment by 2
        const voteCount = (video.doubleDamageEndTime && video.doubleDamageEndTime > Date.now() && String(video.doubleDamageUserId) === String(targetUserId)) ? 2 : 1;

        const updatedVideo = await Video.findByIdAndUpdate(
            videoId,
            { $inc: { [updateField]: voteCount } },
            { new: true }
        );

        // Emit Socket Event (Assuming global.io is set up in central index.js)
        if (global.io) {
            global.io.emit("battle:update", {
                videoId: videoId,
                creatorVotes: updatedVideo.creatorVotes,
                challengerVotes: updatedVideo.challengerVotes,
                votedFor: votedFor,
                userId: userId,
                animationTrigger: "amazing" // Signals the frontend to play the "Amazing" animation
            });
        }

        return res.status(200).json({
            status: true,
            message: "Vote cast successfully! Get ready for the Hype! 🔥",
            data: {
                creatorVotes: updatedVideo.creatorVotes,
                challengerVotes: updatedVideo.challengerVotes,
                isVoted: true,
                votedFor: votedFor,
                animationTrigger: "amazing"
            }
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.applyPowerUp = async (req, res, next) => {
    try {
        const userId = req.query.userId || req.body.userId;
        const videoId = req.body.videoId || req.query.videoId;
        const powerUpType = req.body.powerUpType || req.query.powerUpType;
        const targetUserId = req.body.targetUserId || req.query.targetUserId;

        if (!userId || !videoId || !powerUpType || !targetUserId) {
            return res.status(200).json({ status: false, message: "Missing required fields." });
        }

        const user = await User.findById(userId);
        if (!user || user.isBlock) {
            return res.status(200).json({ status: false, message: "User not found or blocked." });
        }

        const video = await Video.findById(videoId);
        if (!video || !video.isReelBattle || video.battleStatus !== "active") {
            return res.status(200).json({ status: false, message: "Battle not active." });
        }

        // Costs: Fire Up (50 coins), others (20 coins)
        const powerUpCost = powerUpType === "fireUp" ? 50 : 20;

        if (user.coin < powerUpCost) {
            return res.status(200).json({ status: false, message: "Not enough coins." });
        }

        if (powerUpType === "shield") {
            video.shieldEndTime = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
            video.shieldUserId = targetUserId;
        } else if (powerUpType === "doubleDamage") {
            video.doubleDamageEndTime = new Date(Date.now() + 60 * 1000); // 60 seconds
            video.doubleDamageUserId = targetUserId;
        } else if (powerUpType === "fireUp") {
            // "Fire Up" adds 10 votes immediately
            const updateField = String(video.userId) === String(targetUserId) ? "creatorVotes" : "challengerVotes";
            video[updateField] += 10;

            // Notify target user
            const targetUser = await User.findById(targetUserId);
            if (targetUser && targetUser.fcmToken) {
                sendNotification({
                    userId: targetUser._id,
                    title: "Fired Up! 🔥",
                    body: `${user.name} Fired Up your Reel Battle with 10 extra votes!`,
                    type: "REEL_BATTLE",
                    contentId: video._id.toString(),
                    senderId: user._id,
                    senderName: user.name,
                    senderImage: user.image || "",
                    ownerId: video.userId,
                    fcmToken: targetUser.fcmToken,
                });
            }
        } else {
            return res.status(200).json({ status: false, message: "Invalid powerUpType." });
        }

        user.coin -= powerUpCost;
        await Promise.all([
            user.save(),
            video.save(),
            History.create({
                coin: powerUpCost,
                type: HISTORY_TYPE.BATTLE_POWERUP,
                uniqueId: generateHistoryUniqueId(),
                date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
                reason: `Applied Power-up: ${powerUpType}`
            })
        ]);

        if (global.io) {
            global.io.emit("battle:powerup", {
                videoId: videoId.toString(),
                powerUpType,
                targetUserId: targetUserId.toString()
            });
        }

        return res.status(200).json({ status: true, message: "Power-up applied safely!" });
    } catch (error) {
        console.log("Error in applyPowerUp: ", error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

// Fields that must never be exposed through public discovery endpoints.
const BATTLE_SECRET_FIELDS =
    "-hlsEncryptionKey -challengerHlsEncryptionKey -creatorAgoraToken -challengerAgoraToken";

const BATTLE_USER_FIELDS = "name userName image isVerified";

/**
 * Converts a populated battle video document into the flat shape the mobile
 * client (Data model) already understands, with server-computed countdown and
 * the caller's own vote.
 */
const toClientBattle = (video, voteMap) => {
    const creator = video.userId && typeof video.userId === "object" ? video.userId : {};
    const challenger = video.challengerId && typeof video.challengerId === "object" ? video.challengerId : {};
    const id = String(video._id);
    const endMs = video.battleEndTime ? new Date(video.battleEndTime).getTime() : 0;
    const myVote = voteMap ? voteMap.get(id) : undefined;

    return {
        ...video,
        id,
        userId: creator._id ? String(creator._id) : (video.userId ? String(video.userId) : ""),
        name: creator.name || "",
        userName: creator.userName || "",
        userImage: creator.image || "",
        isVerified: !!creator.isVerified,
        challengerId: challenger._id ? String(challenger._id) : (video.challengerId ? String(video.challengerId) : null),
        challengerName: challenger.name || "",
        challengerUserName: challenger.userName || "",
        challengerUserImage: challenger.image || "",
        challengerIsVerified: !!challenger.isVerified,
        remainingSeconds: endMs ? Math.max(0, Math.floor((endMs - Date.now()) / 1000)) : 0,
        isVoted: !!myVote,
        votedFor: myVote || "",
    };
};

const loadVoteMap = async (userId, videos) => {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId) || videos.length === 0) return new Map();
    const votes = await BattleVote.find({
        userId,
        videoId: { $in: videos.map((v) => v._id) },
    }).select("videoId votedFor").lean();
    return new Map(votes.map((v) => [String(v.videoId), v.votedFor]));
};

exports.discoverBattles = async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit || "15", 10) || 15, 40);
        const viewerId = req.query.userId;
        const baseMatch = { isReelBattle: true, isBanned: false, showInFeed: { $ne: false } };

        const [active, open, completed, champions] = await Promise.all([
            Video.find({ ...baseMatch, battleStatus: "active" })
                .select(BATTLE_SECRET_FIELDS)
                .populate("userId", BATTLE_USER_FIELDS)
                .populate("challengerId", BATTLE_USER_FIELDS)
                .sort({ createdAt: -1 })
                .limit(limit)
                .lean(),
            Video.find({ ...baseMatch, battleStatus: "waiting", battleType: "open" })
                .select(BATTLE_SECRET_FIELDS)
                .populate("userId", BATTLE_USER_FIELDS)
                .sort({ createdAt: -1 })
                .limit(limit)
                .lean(),
            Video.find({ ...baseMatch, battleStatus: "ended" })
                .select(BATTLE_SECRET_FIELDS)
                .populate("userId", BATTLE_USER_FIELDS)
                .populate("challengerId", BATTLE_USER_FIELDS)
                .sort({ battleEndTime: -1 })
                .limit(limit)
                .lean(),
            User.find({ isBlock: false, isFake: { $ne: true }, battleXp: { $gt: 0 } })
                .select("name userName image isVerified battlesWon battlesLost battleXp battleLevel battleBadges")
                .sort({ battleXp: -1, battlesWon: -1 })
                .limit(15)
                .lean(),
        ]);

        const voteMap = await loadVoteMap(viewerId, [...active, ...open, ...completed]);
        const shape = (list) => list.map((v) => toClientBattle(v, voteMap));

        return res.status(200).json({
            status: true,
            message: "Battle discovery loaded.",
            data: {
                activeBattles: shape(active),
                openChallenges: shape(open),
                completedBattles: shape(completed),
                champions,
            },
        });
    } catch (error) {
        console.error("Error in discoverBattles:", error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.getBattleHistory = async (req, res) => {
    try {
        const { userId } = req.query;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(200).json({ status: false, message: "Valid userId is required." });
        }

        const objId = new mongoose.Types.ObjectId(userId);
        const [user, battles] = await Promise.all([
            User.findById(objId)
                .select("name userName image isVerified battlesWon battlesLost battleXp battleLevel battleBadges")
                .lean(),
            Video.find({
                isReelBattle: true,
                $or: [{ userId: objId }, { challengerId: objId }],
            })
                .select(BATTLE_SECRET_FIELDS)
                .populate("userId", BATTLE_USER_FIELDS)
                .populate("challengerId", BATTLE_USER_FIELDS)
                .sort({ createdAt: -1 })
                .limit(50)
                .lean(),
        ]);

        const voteMap = await loadVoteMap(userId, battles);

        return res.status(200).json({
            status: true,
            message: "Battle history loaded.",
            data: {
                progression: user,
                battles: battles.map((v) => toClientBattle(v, voteMap)),
            },
        });
    } catch (error) {
        console.error("Error in getBattleHistory:", error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.cancelBattle = async (req, res) => {
    try {
        const userId = req.query.userId || req.body.userId;
        const videoId = req.query.videoId || req.body.videoId;
        if (!userId || !videoId) {
            return res.status(200).json({ status: false, message: "userId and videoId are required." });
        }

        const video = await Video.findById(videoId);
        if (!video || !video.isReelBattle) {
            return res.status(200).json({ status: false, message: "Battle not found." });
        }
        if (String(video.userId) !== String(userId)) {
            return res.status(200).json({ status: false, message: "Only the battle creator can cancel it." });
        }
        if (video.battleStatus !== "waiting") {
            return res.status(200).json({ status: false, message: "Only waiting battles can be cancelled." });
        }

        video.battleStatus = "ignored";
        await video.save();

        if (video.wagerCoins && video.wagerCoins > 0) {
            await User.findByIdAndUpdate(userId, { $inc: { coin: video.wagerCoins } });
        }

        return res.status(200).json({ status: true, message: "Battle cancelled." });
    } catch (error) {
        console.error("Error in cancelBattle:", error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};