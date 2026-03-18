const Video = require("../../models/video.model");
const BattleVote = require("../../models/battleVote.model");
const User = require("../../models/user.model");
const Notification = require("../../models/notification.model");
const { sendNotification } = require("../../util/notificationHelper");
const storageService = require("../../services/storage/StorageService");
const mongoose = require("mongoose");
const ffmpeg = require("fluent-ffmpeg");
const path = require("path");
const fs = require("fs");
const AIClassificationService = require("../../services/aiClassification.service");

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
            .screenshots({
                timestamps: [1],
                filename: path.basename(output),
                folder: path.dirname(output),
                size: '480x?'
            })
            .on("end", () => resolve())
            .on("error", (err) => reject(err));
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

        // Set immediate info
        video.battleStatus = "active";
        video.battleEndTime = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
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
        setImmediate(async () => {
            const originalVideoPath = req.files.videoUrl[0].path;
            const timestamp = Date.now();

            const fileName480 = `storage/challenger_480p_${timestamp}.mp4`;
            const fileName360 = `storage/challenger_360p_${timestamp}.mp4`;
            const fileName240 = `storage/challenger_240p_${timestamp}.mp4`;
            const fileNameThumb = `storage/challenger_thumb_${timestamp}.jpg`;

            const optimizedPath480 = path.resolve(fileName480);
            const optimizedPath360 = path.resolve(fileName360);
            const optimizedPath240 = path.resolve(fileName240);
            const thumbPath = path.resolve(fileNameThumb);

            try {
                if (req?.files?.videoImage) {
                    const uploadResult = await storageService.uploadFile(req.files.videoImage[0], "videos/images");
                    video.challengerVideoImage = uploadResult.url;
                } else {
                    await generateThumbnail(originalVideoPath, thumbPath);
                    const uploadResult = await storageService.uploadFile({
                        path: thumbPath,
                        filename: path.basename(thumbPath),
                        mimetype: "image/jpeg"
                    }, "videos/images");
                    video.challengerVideoImage = uploadResult.url;
                }
                await video.save();

                await Promise.all([
                    runOptimization(originalVideoPath, optimizedPath480, 480, "850k"),
                    runOptimization(originalVideoPath, optimizedPath360, 360, "500k"),
                    runOptimization(originalVideoPath, optimizedPath240, 240, "300k")
                ]);

                const [res480, res360, res240] = await Promise.all([
                    storageService.uploadFile({ path: optimizedPath480, filename: path.basename(fileName480), mimetype: "video/mp4" }, "videos/urls"),
                    storageService.uploadFile({ path: optimizedPath360, filename: path.basename(fileName360), mimetype: "video/mp4" }, "videos/urls"),
                    storageService.uploadFile({ path: optimizedPath240, filename: path.basename(fileName240), mimetype: "video/mp4" }, "videos/urls"),
                ]);

                video.challengerVideoUrl = res480.url;
                video.challengerVideoUrlMedium = res360.url;
                video.challengerVideoUrlLow = res240.url;

                await video.save();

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

                [optimizedPath480, optimizedPath360, optimizedPath240, thumbPath, originalVideoPath].forEach(p => {
                    if (fs.existsSync(p)) fs.unlinkSync(p);
                });

            } catch (err) {
                console.error(err);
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
        }).populate("userId", "name userName image isVerified").sort({ createdAt: -1 });

        return res.status(200).json({ status: true, message: "Pending challenges fetched.", data: videos });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

exports.voteBattle = async (req, res, next) => {
    try {
        if (!req.query.userId || !req.body.videoId || !req.body.votedFor) {
            return res.status(200).json({ status: false, message: "Missing required fields." });
        }

        const { userId } = req.query;
        const { videoId, votedFor } = req.body;

        if (!["creator", "challenger"].includes(votedFor)) {
            return res.status(200).json({ status: false, message: "Invalid votedFor value." });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(200).json({ status: false, message: "User not found." });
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

        // Save vote to BattleVote schema (enforces unique [userId, videoId])
        try {
            const vote = new BattleVote({ videoId, userId, votedFor });
            await vote.save();
        } catch (err) {
            if (err.code === 11000) {
                // Duplicate key error
                return res.status(200).json({ status: false, message: "You have already voted on this battle." });
            }
            throw err;
        }

        // Increment count on Video document
        const updateField = votedFor === "creator" ? "creatorVotes" : "challengerVotes";
        const updatedVideo = await Video.findByIdAndUpdate(
            videoId,
            { $inc: { [updateField]: 1 } },
            { new: true }
        );

        // Emit Socket Event (Assuming global.io is set up in central index.js)
        if (global.io) {
            global.io.emit("battle:update", {
                videoId: videoId,
                creatorVotes: updatedVideo.creatorVotes,
                challengerVotes: updatedVideo.challengerVotes
            });
        }

        return res.status(200).json({
            status: true,
            message: "Vote cast successfully.",
            data: {
                creatorVotes: updatedVideo.creatorVotes,
                challengerVotes: updatedVideo.challengerVotes
            }
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};
