const Video = require("../../models/video.model");
const { formatCount } = require("../../util/formatCount");
const VideoView = require("../../models/videoView.model");
const VideoReach = require("../../models/videoReach.model");
const AIClassificationService = require("../../services/aiClassification.service");
const FollowerFollowing = require("../../models/followerFollowing.model");
const AdCampaign = require("../../models/adCampaign.model");
const { injectAds } = require("../../util/adInjection");
const fs = require("fs");
const mongoose = require("mongoose");
const dayjs = require("dayjs");
const User = require("../../models/user.model");
const Song = require("../../models/song.model");
const LikeHistoryOfPostOrVideo = require("../../models/likeHistoryOfpostOrvideo.model");
const PostOrVideoComment = require("../../models/postOrvideoComment.model");
const LikeHistoryOfpostOrvideoComment = require("../../models/likeHistoryOfpostOrvideoComment.model");
const WatchHistory = require("../../models/watchHistory.model");
const HashTag = require("../../models/hashTag.model");
const HashTagUsageHistory = require("../../models/hashTagUsageHistory.model");
const Report = require("../../models/report.model");
const Notification = require("../../models/notification.model");
const SavedVideo = require("../../models/savedVideo.model");
const admin = require("../../util/privateKey");
const { deleteFiles } = require("../../util/deletefile");
const { deleteFile } = require("../../util/deletefile");
const { generateUniqueVideoOrPostId } = require("../../util/generateUniqueVideoOrPostId");
const ModerationService = require("../../services/moderation.service");
const { rejectContent } = require("../../util/rejectionHelper");

// Storage Service
const storageService = require("../../services/storage/StorageService");

const ffmpeg = require("fluent-ffmpeg");
//const fs = require("fs");
const path = require("path");

// upload video by particular user
exports.uploadvideo = async (req, res, next) => {
  try {
    if (!req.query.userId) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    if (!req.body.videoTime || !req.files || !req.files.videoUrl) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const [uniqueVideoId, user, song] = await Promise.all([
      generateUniqueVideoOrPostId(),
      User.findOne({ _id: req.query.userId, isFake: false }),
      Song.findById(req?.body?.songId)
    ]);

    if (!user) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!settingJSON) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "setting does not found!" });
    }

    if (settingJSON.durationOfShorts < parseInt(req.body.videoTime)) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "your duration of Video greater than decided by the admin." });
    }

    // --- AD PERMISSION CHECK (NEW) ---
    const isAd = req?.body?.isAd === "true" || req?.body?.isAd === true;
    if (isAd && !user.canPostAd) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "You don't have permission to post ads. Contact admin." });
    }
    // ---------------------------------

    if (req?.body?.songId && !song) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "Song does not found." });
    }

    // --- BACKGROUND PROCESSING START ---
    const originalVideoPath = req.files.videoUrl[0].path;
    const timestamp = Date.now();

    // Define unique filenames/paths
    const fileName720 = `storage/720p_${timestamp}.mp4`;
    const fileName480 = `storage/480p_${timestamp}.mp4`;
    const fileName360 = `storage/360p_${timestamp}.mp4`;
    const fileName240 = `storage/240p_${timestamp}.mp4`;
    const fileNameThumb = `storage/thumb_${timestamp}.jpg`;

    const optimizedVideoPath720 = path.resolve(fileName720);
    const optimizedVideoPath480 = path.resolve(fileName480);
    const optimizedVideoPath360 = path.resolve(fileName360);
    const optimizedVideoPath240 = path.resolve(fileName240);
    const thumbPath = path.resolve(fileNameThumb);

    // Reusable optimization engine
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

    // Reusable thumbnail generator
    const generateThumbnail = (input, output) => {
      return new Promise((resolve, reject) => {
        ffmpeg(input)
          .screenshots({
            timestamps: [1], // Capture at 1 second mark
            filename: path.basename(output),
            folder: path.dirname(output),
            size: '480x?'     // Width 480, height auto-calculated
          })
          .on("end", () => resolve())
          .on("error", (err) => reject(err));
      });
    };

    // 1. Create and Save Video record IMMEDIATELY with initial dummy values
    const video = new Video();
    video.userId = user._id;
    video.caption = req?.body?.caption || "";
    video.videoTime = req?.body?.videoTime;
    video.songId = req?.body?.songId ? song._id : video.songId;
    video.uniqueVideoId = uniqueVideoId;
    video.videoUrl = ""; // Will be updated by background task
    video.videoImage = "storage/male.png"; // Placeholder

    // --- ADSENSE 2.0 (NEW) ---
    if (isAd) {
      video.isAd = true;
      video.adStatus = "pending";
      if (req?.body?.campaignId) video.campaignId = req.body.campaignId;
    }
    // -------------------------

    // --- REEL BATTLE PARAMS ---
    if (req?.body?.isReelBattle === "true" || req?.body?.isReelBattle === true) {
      video.isReelBattle = true;
      video.battleType = req?.body?.battleType || "open"; // default to open
      video.battleStatus = "waiting";

      if (video.battleType === "1v1" && req?.body?.challengerId) {
        video.challengerId = req.body.challengerId;
      }
    }

    if (req?.body?.hashTagId) {
      const multipleHashTag = req?.body?.hashTagId.toString().split(",");
      video.hashTagId = multipleHashTag;
    }

    await video.save();

    // Handle hashtags usage history
    if (req?.body?.hashTagId) {
      const multipleHashTag = req?.body?.hashTagId.toString().split(",");
      for (const hashTagId of multipleHashTag) {
        const hashTag = await HashTag.findById(hashTagId);
        if (hashTag) {
          await new HashTagUsageHistory({
            userId: user._id,
            hashTagId: hashTagId,
            videoId: video._id,
          }).save();
        }
      }
    }

    // 2. Return SUCCESS response to user immediately
    res.status(200).json({
      status: true,
      message: "Video has been uploaded. Processing in background.",
      data: {
        ...video._doc,
        shareLink: (global.settingJSON.deepLinkBaseUrl || "https://links.pamtok.com") + "/v/" + video._id
      }
    });

    // 3. BACKGROUND PROCESS (Multi-res, Thumbnail, Moderation)
    setImmediate(async () => {
      console.log(`\x1b[36m[Background]\x1b[0m Processing video: ${video._id}`);
      try {
        // A. Capture Thumbnail or Upload provided image
        if (req?.files?.videoImage) {
          const uploadResult = await storageService.uploadFile(req.files.videoImage[0], "videos/images");
          video.videoImage = uploadResult.url;
        } else {
          await generateThumbnail(originalVideoPath, thumbPath);
          const uploadResult = await storageService.uploadFile({
            path: thumbPath,
            filename: path.basename(thumbPath),
            mimetype: "image/jpeg"
          }, "videos/images");
          video.videoImage = uploadResult.url;
        }
        await video.save();

        // B. Run optimizations (now including 720p)
        await Promise.all([
          runOptimization(originalVideoPath, optimizedVideoPath720, 720, "1500k"), // 720p High Quality
          runOptimization(originalVideoPath, optimizedVideoPath480, 480, "850k"),  // 480p Standard
          runOptimization(originalVideoPath, optimizedVideoPath360, 360, "500k"),  // 360p Medium
          runOptimization(originalVideoPath, optimizedVideoPath240, 240, "300k")   // 240p Low
        ]);

        console.log(`\x1b[32m[Background]\x1b[0m Optimization complete: ${video._id}`);

        // D. Moderation Layer 1: Sensitive Text (Violence, Drugs, Weapons, etc)
        console.log(`\x1b[36m[Moderation]\x1b[0m Running Text check for video: ${video._id}`);
        // Combine caption and hashtags for scanning
        const hashtagText = video.hashTagId ? video.hashTagId.map(t => typeof t === 'object' ? t.hashTag : t).join(" ") : "";
        const textToModerate = `${video.caption} ${hashtagText}`;
        const textMatches = ModerationService.moderateText(textToModerate);

        if (textMatches) {
          console.log(`\x1b[31m[Moderation]\x1b[0m Video ${video._id} rejected due to sensitive text: ${textMatches.map(m => m.category).join(", ")}`);
          await rejectContent(video._id, video.userId, "video");
          [optimizedVideoPath720, optimizedVideoPath480, optimizedVideoPath360, optimizedVideoPath240, thumbPath, originalVideoPath].forEach(p => {
            if (fs.existsSync(p)) fs.unlinkSync(p);
          });
          return;
        }

        // D. Moderation Layer 2: Visual (NSFWJS) - New local solution
        // IMPORTANT: Run this BEFORE storageService.uploadFile because that might delete the local file
        console.log(`\x1b[36m[Moderation]\x1b[0m Running Visual NSFW check for video: ${video._id}`);
        // We use the 480p optimized video for moderation
        const isNSFW = await ModerationService.moderateVideo(optimizedVideoPath480);

        if (isNSFW) {
          console.log(`\x1b[31m[Moderation]\x1b[0m Video ${video._id} rejected due to NSFW content.`);
          await rejectContent(video._id, video.userId, "video");

          // Cleanup local files
          [optimizedVideoPath720, optimizedVideoPath480, optimizedVideoPath360, optimizedVideoPath240, thumbPath, originalVideoPath].forEach(p => {
            if (fs.existsSync(p)) fs.unlinkSync(p);
          });
          return;
        }

        // C. Upload optimized videos to StorageService
        const [res720, res480, res360, res240] = await Promise.all([
          storageService.uploadFile({ path: optimizedVideoPath720, filename: path.basename(fileName720), mimetype: "video/mp4" }, "videos/urls"),
          storageService.uploadFile({ path: optimizedVideoPath480, filename: path.basename(fileName480), mimetype: "video/mp4" }, "videos/urls"),
          storageService.uploadFile({ path: optimizedVideoPath360, filename: path.basename(fileName360), mimetype: "video/mp4" }, "videos/urls"),
          storageService.uploadFile({ path: optimizedVideoPath240, filename: path.basename(fileName240), mimetype: "video/mp4" }, "videos/urls"),
        ]);

        // Update video record with new paths
        video.videoUrl720p = res720.url;
        video.videoUrl = res480.url;
        video.videoUrlMedium = res360.url;
        video.videoUrlLow = res240.url;

        if (req?.body?.mentions) {
          const mentionsArray = req.body.mentions.toString().split(",");
          video.mentions = mentionsArray;
        }

        await video.save();

        // --- DISPATCH NOTIFICATIONS ---
        const { sendNotification } = require("../../util/notificationHelper");
        const uploader = await User.findById(video.userId);

        // 1. Notify Mentioned Users
        if (video.mentions && video.mentions.length > 0) {
          for (const mentionId of video.mentions) {
            const mentionedUser = await User.findById(mentionId);
            if (mentionedUser && mentionedUser.fcmToken) {
              sendNotification({
                userId: mentionedUser._id,
                title: "You're Mentioned! 📣",
                body: `${uploader.name} mentioned you in a Reel.`,
                type: "MENTION",
                contentId: video._id.toString(),
                senderId: uploader._id,
                senderName: uploader.name,
                senderImage: uploader.image || "",
                image: video.videoImage || "", // Rich notification thumbnail
                ownerId: video.userId,
                fcmToken: mentionedUser.fcmToken,
              });
            }
          }
        }

        // 2. Notify Followers
        const followers = await FollowerFollowing.find({ toUserId: uploader._id }).populate("fromUserId");
        if (followers.length > 0) {
          for (const follow of followers) {
            const follower = follow.fromUserId;
            if (follower && follower.fcmToken) {
              sendNotification({
                userId: follower._id,
                title: "New Reel! 🎬",
                body: `${uploader.name} just posted a new Reel.`,
                type: "NEW_VIDEO",
                contentId: video._id.toString(),
                senderId: uploader._id,
                senderName: uploader.name,
                senderImage: uploader.image || "",
                image: video.videoImage || "", // Rich notification thumbnail
                ownerId: video.userId,
                fcmToken: follower.fcmToken,
              });
            }
          }
        }

        // --- AI CLASSIFICATION (BACKGROUND) ---
        console.log(`\x1b[34m[Upload-Flow]\x1b[0m Triggering AI Classification for ${video._id}...`);
        AIClassificationService.classifyContent(video._id, "video");
        console.log(`\x1b[34m[Upload-Flow]\x1b[0m AI Classification call dispatched.`);

        // 3. Notify Target Challenger (1v1 Reel Battle)
        if (video.isReelBattle && video.battleType === "1v1" && video.challengerId) {
          const targetChallenger = await User.findById(video.challengerId);
          if (targetChallenger && targetChallenger.fcmToken) {
            sendNotification({
              userId: targetChallenger._id,
              title: "Reel Battle Challenge! 🔥",
              body: `${uploader.name} challenged you to a 1v1 Reel Battle.`,
              type: "REEL_BATTLE",
              contentId: video._id.toString(),
              senderId: uploader._id,
              senderName: uploader.name,
              senderImage: uploader.image || "",
              image: video.videoImage || "", // Rich notification thumbnail
              ownerId: video.userId,
              fcmToken: targetChallenger.fcmToken,
            });
          }
        }

        // E. Cleanup local files
        [optimizedVideoPath720, optimizedVideoPath480, optimizedVideoPath360, optimizedVideoPath240, thumbPath, originalVideoPath].forEach(p => {
          if (fs.existsSync(p)) fs.unlinkSync(p);
        });
        console.log(`\x1b[32m[Background]\x1b[0m Cleaned up local files.`);

      } catch (err) {
        console.error(`\x1b[31m[Background Error]\x1b[0m`, err);
      }
    });

  } catch (error) {
    console.log(error);
    if (req.files) deleteFiles(req.files);
    return res.status(500).json({ status: false, message: error.message || "Internal Sever Error" });
  }
};

//update video by particular user
exports.updateVideoByUser = async (req, res, next) => {
  try {
    if (!req.query.userId || !req.query.videoId) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "userId and videoId must be requried." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const videoId = new mongoose.Types.ObjectId(req.query.videoId);

    const [user, videoOfUser, song] = await Promise.all([User.findOne({ _id: userId }), Video.findOne({ _id: videoId, userId: userId }), Song.findById(req?.body?.songId)]);

    if (!user) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!videoOfUser) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "video does not found for this user." });
    }

    if (req?.body?.songId) {
      if (!song) {
        if (req.file) deleteFile(req.file);
        return res.status(200).json({ status: false, message: "Song does not found." });
      }
    }

    if (req.file) {
      if (videoOfUser.videoImage) {
        await storageService.deleteFile(videoOfUser.videoImage);
      }
      const uploadResult = await storageService.uploadFile(req.file, "videos/images");
      videoOfUser.videoImage = uploadResult.url;
    }

    if (req?.body?.hashTagId) {
      const existingHistory = await HashTagUsageHistory.find({ userId: user._id, videoId: videoOfUser._id });

      if (existingHistory.length > 0) {
        console.log("Check if a history record already exists for the user and video");

        await HashTagUsageHistory.deleteMany({ userId: user._id, videoId: videoOfUser._id });
      }

      const multipleHashTag = req?.body?.hashTagId.toString().split(",");
      videoOfUser.hashTagId = multipleHashTag.length > 0 ? multipleHashTag : [];

      await Promise.all(
        multipleHashTag.map(async (hashTagId) => {
          const hashTag = await HashTag.findById(hashTagId);

          if (hashTag) {
            console.log("Create a new history record if it doesn't exist");

            const hashTagUsageHistory = new HashTagUsageHistory({
              userId: user._id,
              videoId: videoOfUser._id,
              hashTagId: hashTagId,
            });
            await hashTagUsageHistory.save();
          }
        })
      );
    }

    videoOfUser.songId = req?.body?.songId ? song._id : videoOfUser.songId;
    videoOfUser.caption = req.body.caption ? req.body.caption : videoOfUser.caption;
    await videoOfUser.save();

    return res.status(200).json({ status: true, message: "Video has been updated.", data: videoOfUser });
  } catch (error) {
    if (req.file) deleteFile(req.file);
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Sever Error" });
  }
};





//get particular user's videos
exports.videosOfUser = async (req, res, next) => {
  try {
    if (!req.query.userId || !req.query.toUserId) {
      return res.status(200).json({ status: false, message: "Both userId and toUserId are required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId); // Logged-in userId
    const userIdOfVideo = new mongoose.Types.ObjectId(req.query.toUserId); // userId of video

    const [user, videos] = await Promise.all([
      User.findOne({ _id: userId }).lean(),
      Video.aggregate([
        { $match: { userId: userIdOfVideo } },
        {
          $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
        {
          $lookup: {
            from: "songs",
            localField: "songId",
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
            localField: "hashTagId",
            foreignField: "_id",
            as: "hashTag",
          },
        },
        {
          $lookup: {
            from: "likehistoryofpostorvideos",
            let: { videoId: "$_id" },
            pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$videoId", "$$videoId"] }, { $eq: ["$userId", userId] }] } } }],
            as: "likes",
          },
        },
        {
          $lookup: {
            from: "likehistoryofpostorvideos",
            localField: "_id",
            foreignField: "videoId",
            as: "totalLikes",
          },
        },
        {
          $lookup: {
            from: "postorvideocomments",
            localField: "_id",
            foreignField: "videoId",
            as: "comments",
          },
        },
        {
          $lookup: {
            from: "watchhistories",
            localField: "_id",
            foreignField: "videoId",
            as: "views",
          },
        },
        {
          $addFields: {
            isLike: { $cond: { if: { $gt: [{ $size: "$likes" }, 0] }, then: true, else: false } },
            totalLikes: { $size: "$totalLikes" },
            totalComments: { $size: "$comments" },
            totalViews: { $size: "$views" },
          },
        },
        {
          $project: {
            videoImage: 1,
            songId: 1,
            videoUrl: 1,
            caption: 1,
            isBanned: 1,
            hashTag: "$hashTag.hashTag",
            userId: "$user._id",
            name: "$user.name",
            userName: "$user.userName",
            userImage: "$user.image",
            userIsFake: "$user.isFake",

            songTitle: "$song.songTitle",
            songImage: "$song.songImage",
            songLink: "$song.songLink",
            singerName: "$song.singerName",

            isLike: 1,
            totalLikes: 1,
            totalComments: 1,
            totalViews: 1,
            createdAt: 1,
          },
        },
        { $sort: { createdAt: -1 } },
      ]),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    return res.status(200).json({
      status: true,
      message: "Videos of the particular user.",
      data: videos,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};



exports.getAllVideos = async (req, res, next) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 30; // Increased from 20 to 30 for better prefetching
    const networkSpeed = req.query.networkSpeed || "medium"; // high, medium, low
    const isRefresh = req.query.isRefresh === "true" || req.query.isRefresh === true; // Senior ML Redesign: Manual pull-to-refresh signal
    let now = dayjs();

    if (!settingJSON) {
      return res.status(200).json({ status: false, message: "Settings not found." });
    }

    // 1. Get User Data & Context for Personalization
    const currentUser = await User.findById(userId).lean();
    if (!currentUser || currentUser.isBlock) {
      return res.status(200).json({ status: false, message: currentUser?.isBlock ? "You are blocked by admin." : "User not found." });
    }

    const followingList = await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId");
    const followingStrings = new Set(followingList.map(id => id.toString()));

    // SAS: Get Mutual Follows (Followers who I also follow)
    const mutualFollowsList = await FollowerFollowing.find({ fromUserId: { $in: followingList }, toUserId: userId }).distinct("fromUserId");
    const mutualFollowStrings = new Set(mutualFollowsList.map(id => id.toString()));

    //SAS: Get Interaction Depth (Users I liked/commented on recently) - Limit to last 30 days
    const thirtyDaysAgo = dayjs().subtract(30, 'day').toDate();
    const [recentLikes, recentComments] = await Promise.all([
      LikeHistoryOfPostOrVideo.find({ userId, createdAt: { $gte: thirtyDaysAgo } }).distinct("uploaderId"),
      PostOrVideoComment.find({ userId, createdAt: { $gte: thirtyDaysAgo } }).distinct("uploaderId")
    ]);
    const interactionDepthMap = new Map();
    [...recentLikes, ...recentComments].forEach(uploaderId => {
      const idStr = uploaderId.toString();
      interactionDepthMap.set(idStr, (interactionDepthMap.get(idStr) || 0) + 1);
    });

    const userInterestMap = new Map();
    if (currentUser.interests) {
      currentUser.interests.forEach(interest => {
        userInterestMap.set(interest.hashTagId.toString(), interest.score);
      });
    }

    // Repetition Control: Get BOTH WatchHistory and VideoView records
    const twoHoursAgo = now.subtract(2, 'hour').toDate();
    const [watchedHistory, videoViews] = await Promise.all([
      WatchHistory.find({ userId, createdAt: { $gte: twoHoursAgo } }).distinct("videoId"), // 2-hour hard deduplication
      VideoView.find({ userId, createdAt: { $gte: twoHoursAgo } }).distinct("videoId")
    ]);
    const watchedVideoIds = new Set([...watchedHistory, ...videoViews].map(id => id.toString()));

    // 1.1 Freshness Filter (48h window for Refresh signals)
    const fortyEightHoursAgo = now.subtract(48, 'hour').toDate();
    const recentlyViewedIds = new Set();
    if (isRefresh) {
      const recentlyViewed = await VideoView.find({ userId, createdAt: { $gte: fortyEightHoursAgo } }).distinct("videoId");
      recentlyViewed.forEach(id => recentlyViewedIds.add(id.toString()));
    }

    // 2. Multi-Stage Pipeline: STAGE 1 - Candidate Retrieval
    const feedType = req.query.type || "forYou"; // forYou, following, popular, reelBattle
    const matchCondition = {
      isBanned: false,
      showInFeed: { $ne: false },
      userId: { $ne: userId },
    };

    if (!settingJSON.isFakeData) {
      matchCondition.isFake = false;
    }

    // Apply specific filters based on feedType
    if (feedType === "following") {
      matchCondition.userId = { $in: followingList, $ne: userId };
      // Normal feed: hide 1v1 waiting battles
      matchCondition.$or = [
        { isReelBattle: { $eq: false } },
        { isReelBattle: { $eq: true }, battleType: "open" },
        { isReelBattle: { $eq: true }, battleType: "1v1", battleStatus: { $ne: "waiting" } }
      ];
    } else if (feedType === "reelBattle") {
      matchCondition.isReelBattle = true;
      // Reel battle feed: show open waiting, show all active/ended, hide 1v1 waiting
      matchCondition.$or = [
        { battleType: "open" },
        { battleType: "1v1", battleStatus: { $ne: "waiting" } }
      ];
    } else {
      // For You / Popular feeds: hide 1v1 waiting
      matchCondition.$or = [
        { isReelBattle: { $eq: false } },
        { isReelBattle: { $eq: true }, battleType: "open" },
        { isReelBattle: { $eq: true }, battleType: "1v1", battleStatus: { $ne: "waiting" } }
      ];
    }

    // For "popular", we don't change matchCondition here, but we will rank differently

    // Basic aggregation to get candidates
    // Optimized pool size for balance between variety and performance
    const candidates = await Video.aggregate([
      { $match: matchCondition },
      { $limit: 2000 }, // Get a good pool for scoring
      { $lookup: { from: "songs", localField: "songId", foreignField: "_id", as: "song" } },
      { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "hashtags", localField: "hashTagId", foreignField: "_id", as: "hashTag" } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $lookup: { from: "postorvideocomments", localField: "_id", foreignField: "videoId", as: "totalComments" } },
      { $lookup: { from: "likehistoryofpostorvideos", localField: "_id", foreignField: "videoId", as: "totalLikes" } },
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          let: { videoId: "$_id", userId: userId },
          pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$videoId", "$$videoId"] }, { $eq: ["$userId", "$$userId"] }] } } }],
          as: "likeHistory",
        },
      },
      {
        $project: {
          caption: 1, shareCount: 1, viewCount: 1, isFake: 1, videoImage: 1,
          songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
          userCountry: "$user.country",
          likeCount: 1, commentCount: 1, // Use denormalized counts for speed in Popular feed

          // Reel Battle Fields
          isReelBattle: 1,
          battleType: 1,
          battleStatus: 1,
          battleEndTime: 1,
          challengerId: 1,
          challengerVideoUrl: 1,
          challengerVideoUrlMedium: 1,
          challengerVideoUrlLow: 1,
          challengerVideoImage: 1,
          challengerCaption: 1,
          creatorVotes: 1,
          challengerVotes: 1,

          shareLink: { $concat: [settingJSON.deepLinkBaseUrl || "https://links.pamtok.com", "/v/", { $toString: "$_id" }] },
          userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
          songTitle: "$song.songTitle", songImage: "$song.songImage", songLink: "$song.songLink", singerName: "$song.singerName",
          hashTag: "$hashTag.hashTag",
          videoUrl720p: 1,
          videoUrl: 1,
          videoUrlMedium: 1,
          videoUrlLow: 1,
          totalLikes: { $size: "$totalLikes" },
          totalComments: { $size: "$totalComments" },
          isLike: { $gt: [{ $size: "$likeHistory" }, 0] },
        }
      }
    ]);

    // 3. STAGE 2 - Flexible Scoring based on feedType
    let scoredVideos = candidates.map(video => {
      let finalScore = 0;
      const hoursOld = now.diff(dayjs(video.createdAt), 'hour');

      if (feedType === "popular") {
        // Popular Algorithm: High engagement + Freshness
        // (Likes * 2 + Comments * 3 + Shares * 4) normalized by time decay
        const rawEngagement = (video.totalLikes * 2 + video.totalComments * 3 + video.shareCount * 4);
        const popularFreshness = Math.exp(-0.04 * hoursOld); // Slower decay for popular items
        finalScore = rawEngagement * popularFreshness * 1000;

      } else if (feedType === "following") {
        // Following Feed: Strictly chronological + Interaction boost
        const interactionDepth = interactionDepthMap.get(video.userId.toString()) || 0;
        finalScore = (1000000 / (hoursOld + 1)) + (interactionDepth * 500);

      } else if (feedType === "reelBattle" || feedType === "forYou") {
        // SIE 2.0: Recommendation Algorithm
        const engagementScore = (video.totalLikes * 15 + video.totalComments * 10 + video.shareCount * 25);
        const freshnessScore = Math.exp(-0.06 * hoursOld) * 5000;

        let discoveryBoost = 0;
        if (video.viewCount < 1000 && hoursOld < 48) discoveryBoost = 800;

        let interestScore = 0;
        if (video.hashTagId && Array.isArray(video.hashTagId)) {
          video.hashTagId.forEach(tagId => {
            interestScore += (userInterestMap.get(tagId.toString()) || 0) * 20;
          });
        }

        let socialBonus = 0;
        const isFollowing = followingStrings.has(video.userId.toString());
        const isMutual = mutualFollowStrings.has(video.userId.toString());
        const interactionDepth = interactionDepthMap.get(video.userId.toString()) || 0;

        if (isFollowing) socialBonus += 1500;
        if (isMutual) socialBonus += 2000;
        socialBonus += Math.min(interactionDepth * 150, 3000);

        let geoBonus = 0;
        if (currentUser.country && video.userCountry && currentUser.country.trim().toLowerCase() === video.userCountry.trim().toLowerCase()) {
          geoBonus = 1500;
        }

        // --- BATTLE BOOST ---
        let battleBonus = 0;
        if (video.isReelBattle && video.battleStatus === "active") {
          battleBonus = (engagementScore + freshnessScore) * 0.3; // 30% boost for active battles
        }

        // --- EXPLORATION TRICK (Boundary Content) ---
        // Dedicate 15-20% of the feed to videos outside core interests but trending regionally
        let explorationBoost = 0;
        const isCoreInterest = video.hashTagId && video.hashTagId.some(tagId => (userInterestMap.get(tagId.toString()) || 0) > 50);
        if (!isCoreInterest && video.viewCount > 5000) {
          explorationBoost = 2500; // Force these into the feed
        }

        // --- SESSION-BASED FRESHNESS & ENTROPY ---
        let freshnessPenalty = 0;
        if (isRefresh && recentlyViewedIds.has(video._id.toString())) {
          freshnessPenalty = -100000; // Hard deprioritize
        }

        const entropyBoost = isRefresh ? Math.random() * 2000 : Math.random() * 200;

        finalScore = engagementScore + freshnessScore + discoveryBoost + interestScore + socialBonus + geoBonus + battleBonus + explorationBoost + freshnessPenalty + entropyBoost;
      }

      // Repetition Suppression (Global)
      const watchedPenalty = watchedVideoIds.has(video._id.toString()) ? -50000 : 0;
      finalScore += watchedPenalty;

      return {
        ...video,
        score: finalScore,
        time: getTimeString(video.createdAt, now)
      };
    });

    // 4. STAGE 3 - Ranking & Metadata Enhancement
    scoredVideos.sort((a, b) => b.score - a.score);

    // Ads Injection logic...

    // ARE: Anti-Cluster Logic (Diversity Injection)
    // Ensures no more than 2 videos from the same user appear consecutively
    let finalRankedVideos = [];
    let remainingVideos = [...scoredVideos];
    const totalToRank = Math.min(remainingVideos.length, 1000); // Rank up to 1000 for smooth infinity scroll

    while (remainingVideos.length > 0 && finalRankedVideos.length < totalToRank) {
      let found = false;
      for (let i = 0; i < remainingVideos.length; i++) {
        const video = remainingVideos[i];
        const lastTwoUsers = finalRankedVideos.slice(-2).map(v => v.userId.toString());

        // If this user hasn't dominated the last 2 slots, pick them
        if (!lastTwoUsers.includes(video.userId.toString()) || lastTwoUsers[0] !== lastTwoUsers[1]) {
          finalRankedVideos.push(video);
          remainingVideos.splice(i, 1);
          found = true;
          break;
        }
      }
      // Fail-safe: if everyone left is the same user, just push them
      if (!found) {
        finalRankedVideos.push(remainingVideos.shift());
      }
    }

    // Add any leftovers
    if (remainingVideos.length > 0) finalRankedVideos.push(...remainingVideos);

    let allVideos = finalRankedVideos;

    // Dynamic Video Priority (e.g. from DeepLink)
    if (req.query.videoId) {
      const targetIndex = allVideos.findIndex(v => v._id.toString() === req.query.videoId);
      if (targetIndex !== -1) {
        const [target] = allVideos.splice(targetIndex, 1);
        allVideos.unshift(target);
      }
    }

    // --- ADSENSE 2.0: Fetch & Inject Ads ---
    const fetchAds = async (count = 10) => {
      // 2-hour Ad Deduplication: Get recently viewed ads
      const recentAds = await VideoView.find({
        userId,
        isAd: true,
        createdAt: { $gte: twoHoursAgo }
      }).distinct("videoId");
      const recentAdIds = new Set(recentAds.map(id => id.toString()));

      return await Video.aggregate([
        {
          $match: {
            _id: { $nin: Array.from(recentAdIds).map(id => new mongoose.Types.ObjectId(id)) },
            isAd: true,
            adStatus: "verified", // ONLY DELIVER VERIFIED ADS
            isBanned: false,
            userId: { $ne: userId }
          }
        },
        {
          $lookup: {
            from: "adcampaigns",
            localField: "campaignId",
            foreignField: "_id",
            as: "campaign"
          }
        },
        { $unwind: "$campaign" },
        {
          $match: {
            "campaign.status": "active",
            "campaign.targetCountries": { $in: [new RegExp(currentUser.country || "Global", "i")] },
            // SAS: Add Gender and Interest Targeting
            $and: [
              {
                $or: [
                  { "campaign.targetGenders": { $size: 0 } },
                  { "campaign.targetGenders": { $in: [currentUser.gender] } }
                ]
              },
              {
                $or: [
                  { "campaign.targetInterests": { $size: 0 } },
                  { "campaign.targetInterests": { $in: currentUser.interests ? currentUser.interests.map(i => i.hashTagId) : [] } }
                ]
              }
            ]
          }
        },
        { $sample: { size: count } },
        { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
        { $unwind: "$user" },
        { $lookup: { from: "songs", localField: "songId", foreignField: "_id", as: "song" } },
        { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            caption: 1, videoImage: 1, videoUrl720p: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1, shareCount: 1, viewCount: 1,
            userId: "$user._id", name: "$user.name", userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
            songTitle: "$song.songTitle", songImage: "$song.songImage", singerName: "$song.singerName",
            categoryId: 1, // Required for contextual matching
            isAd: { $literal: true },
            ctaLabel: "$campaign.ctaLabel",
            ctaLink: "$campaign.ctaLink",
            ctaButtonStyle: "$campaign.ctaButtonStyle",
            campaignId: "$campaign._id"
          }
        }
      ]);
    };

    let activeAds = await fetchAds(15); // Fetch more for variety and re-looping support

    // Inject ads into the organic feed
    let finalFeed = injectAds(allVideos, activeAds);

    const startIndex = (start - 1) * limit;

    // INFINITY SCROLL RECYCLING & AD RE-LOOPING: 
    // If the user reaches the end of the pool, we recycle content and trigger a "Secondary Auction" (refetch ads)
    let paginatedData = finalFeed.slice(startIndex, startIndex + limit);

    if (paginatedData.length === 0 && finalFeed.length > 0) {
      console.log(`[SIE-2.0] Feed exhausted for user ${userId}. Triggering Ad Re-looping and Secondary Auction...`);
      const secondaryAds = await fetchAds(5); // Secondary Auction: fresh pool
      const recycledOrganic = allVideos.slice(0, 50); // Recycle some organic
      const recycledFeed = injectAds(recycledOrganic, secondaryAds);
      paginatedData = recycledFeed.slice(0, limit);
    }

    // --- ADAPTIVE QUALITY SELECTION (AQS) ---
    // Select video quality based on networkSpeed and dataSaver settings
    const dataSaver = req.query.dataSaver === 'true' || req.query.dataSaver === true;
    const automatic = req.query.automatic === 'true' || req.query.automatic === true; // New: Opt-in for adaptive logic

    // Helper function to select appropriate video quality with fallback
    const selectVideoQuality = (video, networkSpeed, dataSaver, force720pHD) => {
      // 1. Data Saver Mode: Highest Priority (manual override to save data)
      if (dataSaver) {
        return {
          videoUrl: video.videoUrlLow || video.videoUrlMedium || video.videoUrl || video.videoUrl720p || "",
          selectedQuality: "240p",
          reason: "dataSaver"
        };
      }

      // 2. Force HD Mode: Default behavior unless 'automatic' is true
      if (force720pHD) {
        return {
          videoUrl: video.videoUrl720p || video.videoUrl || video.videoUrlMedium || video.videoUrlLow || "",
          selectedQuality: video.videoUrl720p ? "720p" : (video.videoUrl ? "480p (fallback from 720p)" : (video.videoUrlMedium ? "360p (fallback from 720p)" : "240p (fallback from 720p)")),
          reason: "force720pHD"
        };
      }

      // Network Speed Based Selection with Fallback Chain
      let selectedUrl = "";
      let quality = "";
      let reason = networkSpeed || "default";

      switch (networkSpeed) {
        case "high":
          // Try 720p → 480p → 360p → 240p
          if (video.videoUrl720p) {
            selectedUrl = video.videoUrl720p;
            quality = "720p";
          } else if (video.videoUrl) {
            selectedUrl = video.videoUrl;
            quality = "480p (fallback from 720p)";
          } else if (video.videoUrlMedium) {
            selectedUrl = video.videoUrlMedium;
            quality = "360p (fallback from 720p)";
          } else {
            selectedUrl = video.videoUrlLow || "";
            quality = "240p (fallback from 720p)";
          }
          break;

        case "low":
          // Try 360p → 240p → 480p → 720p
          if (video.videoUrlMedium) {
            selectedUrl = video.videoUrlMedium;
            quality = "360p";
          } else if (video.videoUrlLow) {
            selectedUrl = video.videoUrlLow;
            quality = "240p (fallback from 360p)";
          } else if (video.videoUrl) {
            selectedUrl = video.videoUrl;
            quality = "480p (fallback from 360p)";
          } else {
            selectedUrl = video.videoUrl720p || "";
            quality = "720p (fallback from 360p)";
          }
          break;

        case "medium":
        default:
          // Try 480p → 360p → 720p → 240p (default behavior)
          if (video.videoUrl) {
            selectedUrl = video.videoUrl;
            quality = "480p";
          } else if (video.videoUrlMedium) {
            selectedUrl = video.videoUrlMedium;
            quality = "360p (fallback from 480p)";
          } else if (video.videoUrl720p) {
            selectedUrl = video.videoUrl720p;
            quality = "720p (fallback from 480p)";
          } else {
            selectedUrl = video.videoUrlLow || "";
            quality = "240p (fallback from 480p)";
          }
          break;
      }

      return {
        videoUrl: selectedUrl,
        selectedQuality: quality,
        reason: reason
      };
    };

    // Apply quality selection to all paginated videos
    const optimizedData = paginatedData.map(video => {
      // Default to HD (force720pHD = true) unless 'automatic' is explicitly requested
      const shouldForceHD = !automatic;
      const { videoUrl: selectedUrl, selectedQuality } = selectVideoQuality(video, networkSpeed, dataSaver, currentUser.force720pHD || shouldForceHD);

      // Return video with selected quality URL
      // Keep all quality URLs for potential client-side switching
      return {
        ...video,
        videoUrl: selectedUrl, // Primary URL based on network speed or user preference
        // Keep other qualities for adaptive switching if needed
        videoUrl720p: video.videoUrl720p,
        videoUrlMedium: video.videoUrlMedium,
        videoUrlLow: video.videoUrlLow,
        // Optional: Include quality info for debugging (remove in production if not needed)
        // selectedQuality: selectedQuality
      };
    });

    // Calculate prefetch metadata to help frontend implement smooth buffering
    const hasMore = startIndex + limit < finalFeed.length;
    const nextStart = hasMore ? start + 1 : start;
    const totalAvailable = finalFeed.length;

    return res.status(200).json({
      status: true,
      message: "Retrieve the videos uploaded by users.",
      data: optimizedData,
      // Prefetch metadata for smooth reel loading
      pagination: {
        hasMore,           // Boolean: Are there more videos to fetch?
        nextStart,         // Number: Use this for the next API call
        totalAvailable,    // Number: Total videos in current pool
        currentLimit: limit // Number: Current limit being used
      }
    });

  } catch (error) {
    console.error("Error in getAllVideos (SIE 2.0):", error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Helper function to calculate human-readable time
function getTimeString(createdAt, now) {
  const timeDiff = now.diff(dayjs(createdAt));
  if (timeDiff >= 31536000000) return Math.floor(timeDiff / 31536000000) + " years ago";
  if (timeDiff >= 2592000000) return Math.floor(timeDiff / 2592000000) + " months ago";
  if (timeDiff >= 604800000) return Math.floor(timeDiff / 604800000) + " weeks ago";
  if (timeDiff >= 86400000) return Math.floor(timeDiff / 86400000) + " days ago";
  if (timeDiff >= 3600000) return Math.floor(timeDiff / 3600000) + " hours ago";
  if (timeDiff >= 60000) return Math.floor(timeDiff / 60000) + " minutes ago";
  if (timeDiff >= 1000) return Math.floor(timeDiff / 1000) + " seconds ago";
  return "Just now";
}


//logview
exports.logVideoView = async (req, res) => {
  try {
    const { userId, videoId, watchSeconds, isCompleted } = req.body;

    if (!userId || !videoId) {
      return res.status(200).json({ status: false, message: "Missing required fields." });
    }

    // 1. Find the video to get context for interest updates
    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(200).json({ status: false, message: "Video not found." });
    }

    const uploaderId = video.userId;

    // 2. ONLY log and increment if it's NOT the owner watching
    if (userId.toString() !== uploaderId.toString()) {
      // Create detailed view record
      const viewer = await User.findById(userId);
      const newView = new VideoView({
        userId,
        uploaderId,
        videoId,
        country: viewer ? viewer.country : "Unknown",
        watchSeconds: watchSeconds || 0,
        isCompleted: isCompleted || false,
      });
      await newView.save();

      // Legacy support for WatchHistory (for simpler algorithm suppression)
      const existingHistory = await WatchHistory.findOne({ userId, videoId });
      if (!existingHistory) {
        await new WatchHistory({ userId, videoId, videoUserId: uploaderId }).save();
      }

      // --- ADVANCED: DYNAMIC INTEREST UPDATING ---
      const user = await User.findById(userId);
      if (user && video.hashTagId && Array.isArray(video.hashTagId)) {
        // Calculate point boost based on watch depth
        let pointBoost = 0;
        if (isCompleted) pointBoost = 2;
        else if (watchSeconds > 10) pointBoost = 1;

        if (pointBoost > 0) {
          video.hashTagId.forEach(tagId => {
            const interestIndex = user.interests.findIndex(i => i.hashTagId.toString() === tagId.toString());
            if (interestIndex > -1) {
              user.interests[interestIndex].score += pointBoost;
            } else {
              user.interests.push({ hashTagId: tagId, score: pointBoost });
            }
          });
          await user.save();
        }
      }

      // Increment the public view counter for the uploader
      const uploader = await User.findById(uploaderId);
      if (uploader) {
        uploader.totalViews += 1;
        uploader.formattedTotalViews = formatCount(uploader.totalViews);
        await uploader.save();
      }

      video.viewCount += 1;
      video.formattedViewCount = formatCount(video.viewCount);
      await video.save();

      // --- ADSENSE 2.0: Increment Ad Delivery ---
      if (video.isAd && video.campaignId) {
        const campaign = await AdCampaign.findById(video.campaignId);
        if (campaign && campaign.status === "active") {
          campaign.deliveredViews += 1;

          // Auto-expiration check
          if (campaign.deliveredViews >= campaign.totalBudgetViews) {
            campaign.status = "completed";
          }
          await campaign.save();
        }
      }

      return res.status(200).json({
        status: true, message: "View counted and interests updated."
      });
    } else {
      return res.status(200).json({ status: true, message: "Owner view ignored." });
    }
  } catch (error) {
    console.error("Error in logVideoView:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

//logReach
exports.logVideoReach = async (req, res) => {
  try {
    const { userId, videoId } = req.body;

    if (!userId || !videoId) {
      return res.status(200).json({ status: false, message: "Missing required fields." });
    }

    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(200).json({ status: false, message: "Video not found." });
    }

    const uploaderId = video.userId;

    // Only log if not owner
    if (userId.toString() !== uploaderId.toString()) {
      // Check if reach already logged recently (e.g., within 24 hours) to avoid spam
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const existingReach = await VideoReach.findOne({
        userId,
        videoId,
        createdAt: { $gte: oneDayAgo }
      });

      if (!existingReach) {
        const viewer = await User.findById(userId);
        await VideoReach.create({
          userId,
          videoId,
          uploaderId,
          country: viewer ? viewer.country : "Unknown"
        });
      }
    }

    return res.status(200).json({ status: true, message: "Reach logged." });
  } catch (error) {
    console.error("Error in logVideoReach:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};






//delete video of the particular user
exports.deleteVideoOfUser = async (req, res) => {
  try {
    if (!req.query.videoId || !req.query.userId) {
      return res.status(200).json({ status: false, message: "videoId and userId must be requried." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const videoId = new mongoose.Types.ObjectId(req.query.videoId);

    const [user, video] = await Promise.all([User.findOne({ _id: userId, isFake: false }), Video.findOne({ _id: videoId, userId: userId, isFake: false })]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!video) {
      return res.status(200).json({ status: false, message: "video does not found for that user." });
    }

    res.status(200).json({ status: true, message: "Video has been deleted by the user." });

    const videoImage = video?.videoImage?.split("storage");
    if (videoImage) {
      if (fs.existsSync("storage" + videoImage[1])) {
        fs.unlinkSync("storage" + videoImage[1]);
      }
    }

    const videoUrl = video?.videoUrl?.split("storage");
    if (videoUrl) {
      if (fs.existsSync("storage" + videoUrl[1])) {
        fs.unlinkSync("storage" + videoUrl[1]);
      }
    }

    await Promise.all([
      LikeHistoryOfPostOrVideo.deleteMany({ videoId: video._id }),
      PostOrVideoComment.deleteMany({ videoId: video._id }),
      LikeHistoryOfpostOrvideoComment.deleteMany({ videoId: video._id }),
      WatchHistory.deleteMany({ videoId: video._id }),
      HashTagUsageHistory.deleteMany({ videoId: video._id }),
      Notification.deleteMany({ $or: [{ otherUserId: video?.userId }, { userId: video?.userId }] }),
      Report.deleteMany({ videoId: video._id }),
      Video.deleteOne({ _id: video._id }),
    ]);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Sever Error" });
  }
};

exports.likeOrDislikeOfVideo = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.videoId) {
      return res.status(200).json({ status: false, message: "Oops! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const videoId = new mongoose.Types.ObjectId(req.query.videoId);

    const [user, video, alreadylikedVideo] = await Promise.all([
      User.findOne({ _id: userId }),
      Video.findById(videoId).populate("userId"),
      LikeHistoryOfPostOrVideo.findOne({ userId, videoId }),
    ]);

    if (!user) return res.status(200).json({ status: false, message: "User not found." });
    if (user.isBlock) return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    if (!video) return res.status(200).json({ status: false, message: "Video not found." });

    const videoOwner = video.userId; // video.userId is now the user object due to populate

    if (alreadylikedVideo) {
      // --- LOGIC FOR DISLIKE ---
      await Promise.all([
        LikeHistoryOfPostOrVideo.deleteOne({ userId: user._id, videoId: video._id }),
        Video.findByIdAndUpdate(video._id, { $inc: { likeCount: -1 } })
      ]);

      return res.status(200).json({
        status: true,
        message: "The Video was marked with a dislike by the user.",
        isLike: false,
      });
    } else {
      // --- LOGIC FOR LIKE ---
      const likeHistory = new LikeHistoryOfPostOrVideo();
      likeHistory.userId = user._id;
      likeHistory.videoId = video._id;
      likeHistory.uploaderId = videoOwner._id;

      await Promise.all([
        likeHistory.save(),
        Video.findByIdAndUpdate(video._id, { $inc: { likeCount: 1 } })
      ]);

      // --- NEW: UPDATE USER INTEREST SCORES ---
      // This makes the algorithm in getAllVideos smarter
      if (video.hashTagId && Array.isArray(video.hashTagId)) {
        for (const tagId of video.hashTagId) {
          const interestIndex = user.interests.findIndex(i => i.hashTagId.toString() === tagId.toString());
          if (interestIndex > -1) {
            user.interests[interestIndex].score += 5; // Add 5 points for a Like
          } else {
            user.interests.push({ hashTagId: tagId, score: 5 });
          }
        }
        await user.save();
      }

      // --- NOTIFICATION LOGIC ---
      if (videoOwner && videoOwner.fcmToken && videoOwner._id.toString() !== user._id.toString()) {
        const { sendNotification } = require("../../util/notificationHelper");
        sendNotification({
          userId: videoOwner._id,
          title: "New Like! ❤️",
          body: `${user.name} just liked your video.`,
          type: "LIKE",
          contentId: video._id.toString(),
          senderId: user._id.toString(),
          senderName: user.name,
          senderImage: user.image || "",
          image: video.videoImage || "", // Rich notification thumbnail
          ownerId: videoOwner._id,
          fcmToken: videoOwner.fcmToken,
        });
      }


      return res.status(200).json({
        status: true,
        message: "The Video was marked with a like by the user.",
        isLike: true,
      });
    }
  } catch (error) {
    console.error("Error in likeOrDislikeOfVideo:", error);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
  }
};

exports.shareCountOfVideo = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.videoId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const videoId = new mongoose.Types.ObjectId(req.query.videoId);

    // 1. Validate user and video existence
    const [user, video] = await Promise.all([
      User.findOne({ _id: userId }),
      Video.findById(videoId)
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    if (!video) {
      return res.status(200).json({ status: false, message: "Video not found." });
    }

    // 2. ✅ ATOMIC UPDATE: Increment shareCount
    // This is faster and prevents data collisions in high-traffic scenarios
    const updatedVideo = await Video.findByIdAndUpdate(
      videoId,
      { $inc: { shareCount: 1 } },
      { new: true } // Returns the updated document to the frontend
    );

    return res.status(200).json({
      status: true,
      message: "Success! Video share count increased.",
      video: updatedVideo
    });

  } catch (error) {
    console.error("Error in shareCountOfVideo:", error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error"
    });
  }
};

//delete video
exports.deleteParticularVideo = async (req, res) => {
  try {
    if (!req.query.videoId) {
      return res.status(200).json({ status: false, message: "videoId must be required." });
    }

    const video = await Video.findById(req.query.videoId);
    if (!video) {
      return res.status(200).json({ status: false, message: "No video found with the provided ID." });
    }

    res.status(200).json({ status: true, message: "Success." });

    const videoImage = video?.videoImage?.split("storage");
    if (videoImage) {
      if (fs.existsSync("storage" + videoImage[1])) {
        fs.unlinkSync("storage" + videoImage[1]);
      }
    }

    const videoUrl = video?.videoUrl?.split("storage");
    if (videoUrl) {
      if (fs.existsSync("storage" + videoUrl[1])) {
        fs.unlinkSync("storage" + videoUrl[1]);
      }
    }

    await Promise.all([
      LikeHistoryOfPostOrVideo.deleteMany({ videoId: video._id }),
      PostOrVideoComment.deleteMany({ videoId: video._id }),
      LikeHistoryOfpostOrvideoComment.deleteMany(),
      WatchHistory.deleteMany({ videoId: video._id }),
      HashTagUsageHistory.deleteMany({ videoId: video._id }),
      Report.deleteMany({ videoId: video._id }),
      Notification.deleteMany({ otherUserId: video?.userId }),
      Video.deleteOne({ _id: video._id }),
    ]);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//get videos of the particular song by particular user
exports.fetchVideosOfParticularSong = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.songId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const songId = new mongoose.Types.ObjectId(req.query.songId);
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;

    const [user, song, totalVideosOfSong, videos] = await Promise.all([
      User.findOne({ _id: userId }).lean(),
      Song.findOne({ _id: songId }).lean(),
      Video.countDocuments({ songId: songId, showInFeed: { $ne: false } }),
      Video.aggregate([
        { $match: { songId: songId, showInFeed: { $ne: false } } },
        {
          $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
        {
          $lookup: {
            from: "songs",
            localField: "songId",
            foreignField: "_id",
            as: "song",
          },
        },
        { $unwind: { path: "$song", preserveNullAndEmptyArrays: false } },
        {
          $lookup: {
            from: "hashtags",
            localField: "hashTagId",
            foreignField: "_id",
            as: "hashTag",
          },
        },
        {
          $lookup: {
            from: "likehistoryofpostorvideos",
            let: { videoId: "$_id" },
            pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$videoId", "$$videoId"] }, { $eq: ["$userId", userId] }] } } }],
            as: "likes",
          },
        },
        {
          $lookup: {
            from: "likehistoryofpostorvideos",
            localField: "_id",
            foreignField: "videoId",
            as: "totalLikes",
          },
        },
        {
          $lookup: {
            from: "postorvideocomments",
            localField: "_id",
            foreignField: "videoId",
            as: "comments",
          },
        },
        {
          $lookup: {
            from: "watchhistories",
            localField: "_id",
            foreignField: "videoId",
            as: "views",
          },
        },
        {
          $addFields: {
            isLike: { $cond: { if: { $gt: [{ $size: "$likes" }, 0] }, then: true, else: false } },
            totalLikes: { $size: "$totalLikes" },
            totalComments: { $size: "$comments" },
            totalViews: { $size: "$views" },
          },
        },
        {
          $project: {
            videoImage: 1,
            videoUrl: 1,
            caption: 1,
            isBanned: 1,
            isLike: 1,
            totalLikes: 1,
            totalComments: 1,
            totalViews: 1,
            songId: 1,
            createdAt: 1,
            songTitle: "$song.songTitle",
            songImage: "$song.songImage",
            songLink: "$song.songLink",
            singerName: "$song.singerName",
            hashTag: "$hashTag.hashTag",
            userId: "$user._id",
            name: "$user.name",
            userName: "$user.userName",
            userImage: "$user.image",
            userIsFake: "$user.isFake",
          },
        },
        { $sort: { createdAt: -1 } },
        { $skip: (start - 1) * limit }, //how many records you want to skip
        { $limit: limit },
      ]),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    if (!song) {
      return res.status(200).json({ status: false, message: "Song does not found." });
    }

    return res.status(200).json({
      status: true,
      message: "Retrive videos with the use of that song.",
      totalVideosOfSong: totalVideosOfSong,
      videos: videos,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//toggle save video
exports.toggleSaveVideo = async (req, res) => {
  try {
    const { userId, videoId } = req.query;

    if (!userId || !videoId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const [user, video] = await Promise.all([
      User.findById(userId),
      Video.findById(videoId)
    ]);

    if (!user) return res.status(200).json({ status: false, message: "User not found." });
    if (!video) return res.status(200).json({ status: false, message: "Video not found." });

    const existingSave = await SavedVideo.findOne({ userId, videoId });

    if (existingSave) {
      await SavedVideo.deleteOne({ _id: existingSave._id });
      return res.status(200).json({ status: true, message: "Video removed from Watch Later.", isSaved: false });
    } else {
      const newSave = new SavedVideo({ userId, videoId });
      await newSave.save();
      return res.status(200).json({ status: true, message: "Video added to Watch Later.", isSaved: true });
    }
  } catch (error) {
    console.error("Error in toggleSaveVideo:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

//log ad click
exports.logAdClick = async (req, res) => {
  try {
    const { campaignId, userId } = req.body;

    if (!campaignId) {
      return res.status(200).json({ status: false, message: "campaignId must be required." });
    }

    const campaign = await AdCampaign.findById(campaignId);
    if (!campaign) {
      return res.status(200).json({ status: false, message: "Ad Campaign not found." });
    }

    // Increment click count
    campaign.clickCount += 1;
    await campaign.save();

    return res.status(200).json({
      status: true,
      message: "Ad click logged successfully.",
      data: { clickCount: campaign.clickCount }
    });
  } catch (error) {
    console.error("Error in logAdClick:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

//get saved videos
exports.getSavedVideos = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;

    const user = await User.findById(userId);
    if (!user) return res.status(200).json({ status: false, message: "User not found." });

    const totalSaved = await SavedVideo.countDocuments({ userId });

    // Check if totalSaved is 0 to avoid unnecessary aggregation
    if (totalSaved === 0) {
      return res.status(200).json({
        status: true,
        message: "Success",
        totalSaved: 0,
        data: []
      });
    }

    const savedVideos = await SavedVideo.aggregate([
      { $match: { userId: userId } },
      { $sort: { createdAt: -1 } },
      { $skip: (start - 1) * limit },
      { $limit: limit },
      {
        $lookup: {
          from: "videos",
          localField: "videoId",
          foreignField: "_id",
          as: "video"
        }
      },
      { $unwind: "$video" },
      {
        $lookup: {
          from: "users",
          localField: "video.userId",
          foreignField: "_id",
          as: "user"
        }
      },
      { $unwind: "$user" },
      {
        $lookup: {
          from: "songs",
          localField: "video.songId",
          foreignField: "_id",
          as: "song"
        }
      },
      { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: "$video._id",
          caption: "$video.caption",
          videoImage: "$video.videoImage",
          videoUrl: "$video.videoUrl",
          createdAt: "$video.createdAt",
          savedAt: "$createdAt",
          name: "$user.name",
          userName: "$user.userName",
          userImage: "$user.image",
          songTitle: "$song.songTitle",
          songImage: "$song.songImage",
          singerName: "$song.singerName",
        }
      }
    ]);

    return res.status(200).json({
      status: true,
      message: "Success",
      totalSaved,
      data: savedVideos
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
