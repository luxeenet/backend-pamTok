const Video = require("../models/video.model");
const Post = require("../models/post.model");
const Notification = require("../models/notification.model");
const User = require("../models/user.model");
const LikeHistoryOfPostOrVideo = require("../models/likeHistoryOfpostOrvideo.model");
const PostOrVideoComment = require("../models/postOrvideoComment.model");
const LikeHistoryOfpostOrvideoComment = require("../models/likeHistoryOfpostOrvideoComment.model");
const WatchHistory = require("../models/watchHistory.model");
const HashTagUsageHistory = require("../models/hashTagUsageHistory.model");
const Report = require("../models/report.model");
const storageService = require("../services/storage/StorageService");
const { sendNotification } = require("./notificationHelper");
const fs = require("fs");

/**
 * Handles rejection of content (Video or Post)
 * Deletes all associated files, data, and notifies the user.
 */
exports.rejectContent = async (contentId, userId, type = "video", reason = "nsfw") => {
    try {
        console.log(`\x1b[31m[Rejection]\x1b[0m Rejecting ${type}: ${contentId}`);

        const user = await User.findById(userId);
        if (!user) return;

        let content;
        if (type === "video") {
            content = await Video.findById(contentId);
        } else {
            content = await Post.findById(contentId);
        }

        if (!content) return;

        // 1. Send Rejection Notification
        if (user.fcmToken) {
            let notificationBody = `Your ${type} post was rejected due to inappropriate content (NSFW). It has been deleted automatically.`;

            if (reason === "copyright") {
                notificationBody = `Your ${type} post was rejected because it contains copyrighted brand content (e.g. TikTok, YouTube logo). It has been deleted automatically.`;
            }

            sendNotification({
                userId: user._id,
                title: "Content Rejected",
                body: notificationBody,
                type: "REJECTION",
                contentId: contentId.toString(),
                fcmToken: user.fcmToken,
            });
        }

        // 2. Delete Files from Storage
        if (type === "video") {
            if (content.videoImage) await storageService.deleteFile(content.videoImage);
            if (content.videoUrl) await storageService.deleteFile(content.videoUrl);
            if (content.videoUrl720p) await storageService.deleteFile(content.videoUrl720p);
            if (content.videoUrlMedium) await storageService.deleteFile(content.videoUrlMedium);
            if (content.videoUrlLow) await storageService.deleteFile(content.videoUrlLow);
        } else {
            if (content.mainPostImage) await storageService.deleteFile(content.mainPostImage);
            if (content.postImage && content.postImage.length > 0) {
                for (const img of content.postImage) {
                    await storageService.deleteFile(img);
                }
            }
        }

        // 3. Delete from Database
        const promises = [
            LikeHistoryOfPostOrVideo.deleteMany({ [type === "video" ? "videoId" : "postId"]: contentId }),
            PostOrVideoComment.deleteMany({ [type === "video" ? "videoId" : "postId"]: contentId }),
            LikeHistoryOfpostOrvideoComment.deleteMany({ [type === "video" ? "videoId" : "postId"]: contentId }),
            HashTagUsageHistory.deleteMany({ [type === "video" ? "videoId" : "postId"]: contentId }),
            Report.deleteMany({ [type === "video" ? "videoId" : "postId"]: contentId }),
            Notification.deleteMany({ $or: [{ senderId: user._id }, { userId: user._id }], contentId: contentId.toString() }),
        ];

        if (type === "video") {
            promises.push(WatchHistory.deleteMany({ videoId: contentId }));
            promises.push(Video.deleteOne({ _id: contentId }));
        } else {
            promises.push(Post.deleteOne({ _id: contentId }));
        }

        await Promise.all(promises);
        console.log(`\x1b[32m[Rejection]\x1b[0m ${type} ${contentId} fully removed.`);

    } catch (error) {
        console.error(`[Rejection] Error rejecting ${type}:`, error);
    }
};
