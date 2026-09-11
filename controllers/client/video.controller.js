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
const SleepCreator = require("../../models/sleepCreator.model");
const admin = require("../../util/privateKey");
const { deleteFiles } = require("../../util/deletefile");
const { deleteFile } = require("../../util/deletefile");
const { generateUniqueVideoOrPostId } = require("../../util/generateUniqueVideoOrPostId");
const ModerationService = require("../../services/moderation.service");
const { rejectContent } = require("../../util/rejectionHelper");
const LiveUser = require("../../models/liveUser.model");
const LiveHistory = require("../../models/liveHistory.model");
const { getLinkMetadata } = require("../../util/linkPreviewHelper");
const History = require("../../models/history.model");
const Playlist = require("../../models/playlist.model");
const { HISTORY_TYPE } = require("../../types/constant");

// Storage Service
const storageService = require("../../services/storage/StorageService");

const ffmpeg = require("fluent-ffmpeg");
//const fs = require("fs");
const path = require("path");
const RecommendationService = require("../../services/recommendation.service");
const VideoProcessingService = require("../../services/videoProcessing.service");

// ── 4-Tier Feed Pipeline Modules ───────────────────────────────────────────
const redisFeed = require("../../services/redisFeed.service");
const userAffinity = require("../../services/userAffinity.service");
const feedSession = require("../../services/feedSession.service");
const { calculatePostScore, interleaveCreators } = require("../../util/feedScoring");

// Per-user candidate cache: keyed by userId+feedType+category
const candidateCache = new Map();
const userSessionSeeds = new Map();
const CACHE_TTL = 30000; // 30s — shorter TTL so new content surfaces faster

// Per-user page-level entropy: new random seed every page scroll for true variety
const userPageSeeds = new Map();

const clearCandidateCache = () => {
  candidateCache.clear();
  userSessionSeeds.clear();
  userPageSeeds.clear();
  if (redisFeed && typeof redisFeed.invalidateCandidatePools === "function") {
    redisFeed.invalidateCandidatePools().catch(err => console.warn("[RedisFeed] Invalidation failed:", err.message));
  }
};
exports.clearCandidateCache = clearCandidateCache;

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


// upload video by particular user
exports.uploadvideo = async (req, res, next) => {
  try {
    if (!req.query.userId) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    // --- REEL VS VIDEO DETERMINATION ---
    // If playlistId is present, it's ALWAYS a Normal Video (isReel = false)
    // Otherwise, respect the isReel flag from UI. Default to true (Reel) if not specified and not in playlist.
    const isPost = req.body.type === "post" ||
      req.body.type === "poll" ||
      req.body.type === "text" ||
      req.body.isPost === "true" ||
      req.body.isPost === true;
    let isReel = true;
    if (isPost) {
      isReel = false;
    } else if (req.body.playlistId) {
      isReel = false;
    } else if (req.body.isReel === "false" || req.body.isReel === false) {
      isReel = false;
    } else if (req.body.isReel === "true" || req.body.isReel === true) {
      isReel = true;
    }

    const isImageReel = req.body.type === "image_carousel" || (req.files && req.files.images && req.files.images.length > 0);
    const hasVideo = (req.files && req.files.videoUrl && req.files.videoUrl.length > 0) || req.body.videoUrl;
    const isTextOrImagePost = (isPost || isImageReel) && !hasVideo;

    if (!isPost && !isImageReel && (!req.body.videoTime || !req.files || !req.files.videoUrl || (Array.isArray(req.files.videoUrl) && req.files.videoUrl.length === 0))) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: `Invalid details. videoUrl and videoTime are required for ${isReel ? "reels" : "videos"}.` });
    }

    // Validate ObjectIds before querying to prevent CastError
    if (req.body.songId && !mongoose.Types.ObjectId.isValid(req.body.songId)) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "Invalid songId." });
    }

    const [uniqueVideoId, user, song] = await Promise.all([
      generateUniqueVideoOrPostId(),
      User.findOne({ _id: req.query.userId, isFake: false }),
      req.body.songId ? Song.findById(req.body.songId) : Promise.resolve(null)
    ]);

    if (!user) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!global.settingJSON) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "setting does not found!" });
    }

    // --- DURATION VALIDATION (DYNAMIC) ---
    const maxDuration = isReel ? global.settingJSON.durationOfShorts : (global.settingJSON.durationOfVideo || 1800);
    if (!isImageReel && maxDuration < parseInt(req.body.videoTime)) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: `Your ${isReel ? "Reel" : "Video"} duration is greater than allowed by the admin (${maxDuration}s).` });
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

    // --- BACKGROUND PROCESSING PREP ---
    let originalVideoPath, fileName720, fileName480, fileName360, fileName240, fileNameThumb;
    let optimizedVideoPath720, optimizedVideoPath480, optimizedVideoPath360, optimizedVideoPath240, thumbPath;
    const timestamp = Date.now();

    // For post types that have no video (text/poll posts), skip video path extraction entirely.
    const hasVideoFile = req.files && req.files.videoUrl && req.files.videoUrl.length > 0;

    if (!isImageReel && hasVideoFile) {
      originalVideoPath = req.files.videoUrl[0].path;

      // Define unique filenames/paths
      fileName720 = `storage/720p_${timestamp}.mp4`;
      fileName480 = `storage/480p_${timestamp}.mp4`;
      fileName360 = `storage/360p_${timestamp}.mp4`;
      fileName240 = `storage/240p_${timestamp}.mp4`;
      fileNameThumb = `storage/thumb_${timestamp}.jpg`;

      optimizedVideoPath720 = path.resolve(fileName720);
      optimizedVideoPath480 = path.resolve(fileName480);
      optimizedVideoPath360 = path.resolve(fileName360);
      optimizedVideoPath240 = path.resolve(fileName240);
      thumbPath = path.resolve(fileNameThumb);
    }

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
          .outputOptions([
            "-ss 0.5",     // Seek to 0.5s to avoid initial black/blank frames
            "-vframes 1"   // Extract exactly 1 frame
          ])
          .on("end", () => resolve())
          .on("error", (err) => reject(err))
          .save(output);
      });
    };

    // Reusable image optimizer (NEW)
    const optimizeImage = (input, output) => {
      return new Promise((resolve, reject) => {
        ffmpeg(input)
          .outputOptions([
            "-vf scale=w=1080:h=1920:force_original_aspect_ratio=decrease",
            "-q:v 5" // Good balance of quality and size
          ])
          .on("end", () => resolve())
          .on("error", (err) => reject(err))
          .save(output);
      });
    };

    // 1. Create and Save Video record IMMEDIATELY with initial dummy values
    const video = new Video();
    video.userId = user._id;
    video.caption = req?.body?.caption || "";
    video.videoTime = isPost ? 0 : (isImageReel ? (req?.body?.videoTime || 15) : req?.body?.videoTime);
    video.songId = req?.body?.songId ? song._id : video.songId;
    video.categoryId = (req?.body?.categoryId && mongoose.Types.ObjectId.isValid(req.body.categoryId)) ? new mongoose.Types.ObjectId(req.body.categoryId) : null;
    video.uniqueVideoId = uniqueVideoId;
    video.videoUrl = ""; // Will be updated by background task
    video.videoImage = isPost ? "" : "storage/male.png"; // Placeholder
    video.type = isPost ? "post" : (isImageReel ? "image_carousel" : "video");
    video.isReel = isReel; // Set based on determination above
    video.images = []; // Will be populated by background task
    video.isProcessing = true; // Mark as processing
    video.likeCount = 0;
    video.commentCount = 0;
    video.viewCount = 0;
    video.shareCount = 0;

    // Handle Poll Post (dynamic poll creation)
    if (req.body.pollQuestion && req.body.pollOptions) {
      let optionsList = [];
      try {
        optionsList = typeof req.body.pollOptions === 'string' ? JSON.parse(req.body.pollOptions) : req.body.pollOptions;
      } catch (e) {
        if (typeof req.body.pollOptions === 'string') {
          optionsList = req.body.pollOptions.split(",");
        }
      }
      if (optionsList && optionsList.length > 0) {
        video.poll = {
          question: req.body.pollQuestion,
          options: optionsList.map(opt => ({ optionText: opt.trim(), votes: [] }))
        };
      }
    }

    // --- SOUND REUSE (NEW) ---
    if (req?.body?.originalVideoId) {
      video.originalVideoId = req.body.originalVideoId;
      video.isOriginalSound = false;
    }

    // --- ADSENSE 2.0 (NEW) ---
    if (isAd) {
      video.isAd = true;
      video.adStatus = "pending";
      if (req?.body?.campaignId) video.campaignId = req.body.campaignId;
    }
    // -------------------------

    // --- REEL BATTLE PARAMS ---
    if (req?.body?.isReelBattle === "true" || req?.body?.isReelBattle === true) {
      const wagerCoins = req?.body?.wagerCoins ? parseInt(req.body.wagerCoins) : 0;

      if (wagerCoins > 0) {
        if (user.coin < wagerCoins) {
          if (req.files) deleteFiles(req.files);
          return res.status(200).json({
            status: false,
            message: "Insufficient coins to start this battle. Please recharge your wallet.",
            rechargeRequired: true
          });
        }
        user.coin -= wagerCoins;
        await user.save();
      }

      video.isReelBattle = true;
      video.battleType = req?.body?.battleType || "open"; // default to open
      video.battleStatus = "waiting";
      video.wagerCoins = wagerCoins;
      video.battleDurationHours = req?.body?.battleDurationHours ? parseInt(req.body.battleDurationHours) : 24;

      if (video.battleType === "1v1" && req?.body?.challengerId) {
        video.challengerId = req.body.challengerId;
      }
    }

    // --- PLAYLIST & MONETIZATION (NEW) ---
    if (req?.body?.playlistId) {
      const playlist = await Playlist.findOne({ _id: req.body.playlistId, userId: user._id });
      if (!playlist) {
        if (req.files) deleteFiles(req.files);
        return res.status(200).json({ status: false, message: "Playlist not found or you don't own it." });
      }
      video.playlistId = playlist._id;
      video.playlistOrder = playlist.videoCount + 1;
      // video.isReel = false; // Already handled at top
      playlist.videoCount += 1;
      await playlist.save();
    }

    if (req?.body?.coins) {
      video.coins = parseInt(req.body.coins) || 0;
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
        shareLink: ((global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com") + (video.playlistId ? "/l/" + video.playlistId : (isTextOrImagePost ? "/p/" + video._id : (video.isReel === false ? "/v/" + video._id : "/reel/" + video._id)))
      }
    });

    // 3. BACKGROUND PROCESS (Multi-res, Thumbnail, Moderation, Notifications)
    const protocol = req.headers["x-forwarded-proto"] || req.protocol;
    const apiBaseUrl = (protocol === "http" ? "https" : protocol) + "://" + req.get("host");
    setImmediate(async () => {
      await VideoProcessingService.processVideoBackground(video, req.files, req.body, apiBaseUrl);
      // Invalidate candidate pool caches so the new upload surfaces immediately
      // in everyone's next feed request without waiting for the 30s TTL.
      clearCandidateCache();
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
    if (req.body.coins !== undefined) {
      videoOfUser.coins = parseInt(req.body.coins) || 0;
    }

    // --- ENHANCED CAPTION PARSING ON UPDATE ---
    const commentText = videoOfUser.caption || "";

    // 1. Mentions
    const mentionRegex = /@(\w+)/g;
    const mentionedUsernames = [];
    let match;
    while ((match = mentionRegex.exec(commentText)) !== null) {
      mentionedUsernames.push(match[1]);
    }
    if (mentionedUsernames.length > 0) {
      const mentionedUsers = await User.find({ userName: { $in: mentionedUsernames } }).select("_id");
      videoOfUser.mentions = mentionedUsers.map(u => u._id);
    }

    // 2. Hashtags
    const hashtagRegex = /#(\w+)/g;
    const hashtagNames = [];
    while ((match = hashtagRegex.exec(commentText)) !== null) {
      hashtagNames.push(match[1]);
    }
    if (hashtagNames.length > 0) {
      const hashtagIds = [];
      await HashTagUsageHistory.deleteMany({ userId: user._id, videoId: videoOfUser._id });
      for (const name of hashtagNames) {
        let hashtag = await HashTag.findOne({ hashTag: name.toLowerCase() });
        if (!hashtag) {
          hashtag = await HashTag.create({ hashTag: name.toLowerCase() });
        }
        hashtagIds.push(hashtag._id);
        await new HashTagUsageHistory({
          userId: user._id,
          videoId: videoOfUser._id,
          hashTagId: hashtag._id,
        }).save();
      }
      videoOfUser.hashtags = hashtagIds;
    }

    // 3. Link Preview
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urls = commentText.match(urlRegex);
    if (urls && urls.length > 0) {
      const linkMetadata = await getLinkMetadata(urls[0]);
      if (linkMetadata) {
        videoOfUser.linkMetadata = linkMetadata;
      }
    } else {
      videoOfUser.linkMetadata = { title: "", image: "", description: "", url: "" };
    }

    await videoOfUser.save();
    clearCandidateCache();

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
    if (!req.query.toUserId) {
      return res.status(200).json({ status: false, message: "toUserId is required." });
    }

    const userId_raw = req.query.userId;
    const userId = userId_raw && userId_raw.trim() !== "" ? new mongoose.Types.ObjectId(userId_raw) : null;
    const userIdOfVideo = new mongoose.Types.ObjectId(req.query.toUserId); // userId of video

    const followingList = userId ? await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId") : [];

    const isSelf = userId && userId.toString() === userIdOfVideo.toString();
    const matchQuery = {
      userId: userIdOfVideo,
    };

    if (!isSelf) {
      matchQuery.isProcessing = { $ne: true }; // Filter out processing videos for other users
    }

    if (req.query.type === "reel") {
      matchQuery.isReelBattle = false;
      matchQuery.isReel = true;
      matchQuery.type = { $ne: "image_carousel" };
      matchQuery.playlistId = null;
    } else if (req.query.type === "post") {
      matchQuery.isReelBattle = false;
      matchQuery.$or = [
        { type: { $in: ["post", "poll", "text", "image_carousel"] } },
        { isReel: false }
      ];
      matchQuery.playlistId = null;
    } else if (req.query.type === "reelBattle") {
      matchQuery.isReelBattle = true;
    } else {
      matchQuery.isReelBattle = false;
    }

    if (req.query.isPlaylist !== undefined) {
      const isPlaylist = req.query.isPlaylist === "true" || req.query.isPlaylist === true;
      if (isPlaylist) {
        matchQuery.playlistId = { $ne: null, $exists: true };
        matchQuery.type = { $nin: ["post", "image_carousel", "poll"] };
      } else {
        matchQuery.$or = [
          { playlistId: null },
          { playlistId: { $exists: false } }
        ];
      }
    }

    const page = req.query.page ? parseInt(req.query.page) : null;
    const limit = req.query.limit ? parseInt(req.query.limit) : null;

    const pipeline = [
      {
        $match: matchQuery
      },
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
          preserveNullAndEmptyArrays: true,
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
          as: "totalComments",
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
        $lookup: {
          from: "users",
          localField: "challengerId",
          foreignField: "_id",
          as: "challengerUser"
        }
      },
      { $unwind: { path: "$challengerUser", preserveNullAndEmptyArrays: true } },
      // --- SOUND REUSE LOOKUP (NEW) ---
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
      // --------------------------------
      {
        $lookup: {
          from: "battlevotes",
          let: { videoId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$videoId", "$$videoId"] },
                    { $eq: ["$userId", userId] }
                  ]
                }
              }
            }
          ],
          as: "userVote"
        }
      },
      { $unwind: { path: "$userVote", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          isLike: { $cond: { if: { $gt: [{ $size: "$likes" }, 0] }, then: true, else: false } },
          totalLikes: { $size: "$totalLikes" },
          totalComments: { $size: "$totalComments" },
          totalViews: { $size: "$views" },
          remainingSeconds: {
            $cond: {
              if: { $and: ["$isReelBattle", "$battleEndTime"] },
              then: {
                $max: [0, { $floor: { $divide: [{ $subtract: ["$battleEndTime", new Date()] }, 1000] } }]
              },
              else: 0
            }
          }
        },
      },
      {
        $project: {
          videoImage: 1,
          images: 1,
          type: 1,
          poll: 1,
          songId: 1,
          videoUrl: 1,
          videoUrl720p: 1,
          videoUrlMedium: 1,
          videoUrlLow: 1,
          caption: 1,
          isBanned: 1,
          playlistId: 1,
          playlistTitle: 1,
          hashTag: "$hashTag.hashTag",
          userId: "$user._id",
          name: "$user.name",
          userName: "$user.userName",
          userImage: "$user.image",
          userIsFake: "$user.isFake",
          isVerified: "$user.isVerified",

          isLike: 1,
          totalLikes: 1,
          totalComments: 1,
          totalViews: 1,

          // Standardized field names for real-time counts
          likeCount: "$totalLikes",
          commentCount: "$totalComments",
          viewCount: "$totalViews",

          createdAt: 1,

          // Reel Battle Metadata
          isReelBattle: { $literal: false },
          battleType: 1,
          battleStatus: 1,
          battleEndTime: 1,
          battleDurationHours: 1,
          wagerCoins: 1,
          remainingSeconds: 1,

          challengerId: 1,
          challengerVideoUrl: 1,
          challengerVideoUrlMedium: 1,
          challengerVideoUrlLow: 1,
          challengerVideoImage: 1,
          challengerCaption: 1,

          creatorVotes: 1,
          challengerVotes: 1,

          isVoted: { $cond: { if: "$userVote", then: true, else: false } },
          votedFor: { $ifNull: ["$userVote.votedFor", ""] },

          challengerName: { $ifNull: ["$challengerUser.name", ""] },
          challengerUserName: { $ifNull: ["$challengerUser.userName", ""] },
          challengerUserImage: { $ifNull: ["$challengerUser.image", ""] },
          challengerIsVerified: { $ifNull: ["$challengerUser.isVerified", false] },

          isFollowing: {
            $cond: {
              if: userId ? { $in: ["$user._id", followingList] } : false,
              then: true,
              else: false
            }
          },

          // --- STANDARDIZED AUDIO METADATA (NEW) ---
          isOriginalSound: 1,
          originalVideoId: 1,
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
                      else: { $ifNull: ["$user.userName", "Creator"] }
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
                  else: { $ifNull: ["$user.userName", { $ifNull: ["$user.name", "Creator"] }] }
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
                      else: { $ifNull: ["$user.userName", "Creator"] }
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
                  else: { $ifNull: ["$user.userName", "Creator"] }
                }
              }
            }
          },
          songImage: { $ifNull: ["$song.songImage", "$user.image"] }, // Fallback to creator image if not a library song

          shareLink: {
            $cond: {
              if: { $ne: ["$playlistId", null] },
              then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/l/", { $toString: "$playlistId" }] },
              else: {
                $cond: {
                  if: {
                    $and: [
                      { $in: ["$type", ["post", "poll", "text", "image_carousel"]] },
                      { $or: [{ $eq: ["$videoUrl", null] }, { $eq: ["$videoUrl", ""] }] }
                    ]
                  },
                  then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/p/", { $toString: "$_id" }] },
                  else: {
                    $cond: {
                      if: { $eq: [{ $ifNull: ["$isReel", true] }, false] },
                      then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/v/", { $toString: "$_id" }] },
                      else: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/reel/", { $toString: "$_id" }] }
                    }
                  }
                }
              }
            }
          },
          isReel: {
            $cond: {
              if: { $in: ["$type", ["post", "poll", "text"]] },
              then: false,
              else: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] }
            }
          },
          playbackConfig: {
            autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] },
            loop: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] },
            isMuted: { $literal: true },
            preload: { $literal: false } // Will be determined in pagination logic
          }
        },
      },
      { $sort: { createdAt: -1 } },
    ];

    if (page && limit) {
      pipeline.push({ $skip: (page - 1) * limit });
      pipeline.push({ $limit: limit });
    }

    const [user, videos] = await Promise.all([
      userId ? User.findOne({ _id: userId }).lean() : null,
      Video.aggregate(pipeline),
    ]);

    if (userId && !user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (user && user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    const sanitizedVideos = videos.map(v => ({
      ...v,
      poll: sanitizePoll(v.poll, userId)
    }));

    const isPostType = (v) => {
      if (v.isReel === true && v.type !== "image_carousel") return false; // Reels (excluding image_carousel) -> NOT a Post
      if (v.playlistId !== null && v.playlistId !== undefined && v.playlistId !== "") return false; // Playlist Video / Individual Playlist Video -> NOT a Post
      return (
        v.type === "post" ||
        v.type === "poll" ||
        v.type === "video" ||
        v.type === "image_carousel" ||
        (v.poll && v.poll.options && v.poll.options.length > 0) ||
        (v.images && Array.isArray(v.images) && v.images.length > 0) ||
        (v.caption && v.caption.trim() !== "")
      );
    };

    const posts = sanitizedVideos.filter(v => isPostType(v)); // Post Video, Post Image Carousel, Post Text, Post Poll

    const playlistVideos = sanitizedVideos.filter(v =>
      !isPostType(v) &&
      v.isReel !== true &&
      v.playlistId !== null &&
      v.playlistId !== undefined &&
      v.playlistId !== ""
    ); // Individual Playlist Videos

    const reels = sanitizedVideos.filter(v =>
      v.isReel === true && v.type !== "image_carousel"
    ); // Only Reel Video (excluding image_carousel)

    return res.status(200).json({
      status: true,
      message: "Videos of the particular user.",
      data: sanitizedVideos,
      reels: reels,
      posts: posts,
      playlistVideos: playlistVideos
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};



exports.getAllVideos = async (req, res, next) => {
  try {
    const userId_raw = req.query.userId;
    const userId = userId_raw && userId_raw.trim() !== "" ? new mongoose.Types.ObjectId(userId_raw) : null;
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 30; // Increased from 20 to 30 for better prefetching
    const networkSpeed = req.query.networkSpeed || "medium"; // high, medium, low
    const isRefresh = req.query.isRefresh === "true" || req.query.isRefresh === true; // Senior ML Redesign: Manual pull-to-refresh signal
    const dataSaver = req.query.dataSaver === 'true' || req.query.dataSaver === true;
    const automatic = req.query.automatic === 'true' || req.query.automatic === true; // New: Opt-in for adaptive logic
    const seenIdsStr = req.query.seenIds || "";
    const seenIdsArray = seenIdsStr.split(",").filter(id => id.trim().length > 0);
    const strictSeenIds = new Set(seenIdsArray.slice(-15));
    const seenIds = new Set(seenIdsArray);

    const isPlaylist = req.query.isPlaylist === "true" || req.query.isPlaylist === true;
    const feedType = req.query.type || "forYou";
    const categoryId = req.query.categoryId;
    const cacheKey = `${feedType}_${isPlaylist ? "home" : "reel"}${categoryId ? "_" + categoryId : ""}`;

    // ── Redis Seen-ID: load persisted seen posts (supplement DB WatchHistory) ──
    const redisSeen = userId ? await redisFeed.getSeenPosts(userId) : new Set();
    // On pull-to-refresh, drop the last 2h of Redis-tracked seen IDs so fresh
    // content surfaces immediately without losing the older seen-penalty history.
    if (isRefresh && userId) {
      await redisFeed.purgeFreshSeenOnRefresh(userId);
      await feedSession.clearSession(userId);
      await redisFeed.clearUserFeedCache(userId, cacheKey);
    }

    const sessionServedIds = userId ? await feedSession.getServedSessionIds(userId) : new Set();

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

      // 2. Force HD Mode: Only if explicitly user-requested and automatic is false
      if (force720pHD && !automatic && req.query.networkSpeed === undefined) {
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

    let now = dayjs();

    // Per-user, per-page entropy seed: regenerate on every page request for true variety.
    // The session seed only provides a stable base; the page seed gives unique ordering per scroll.
    const userKey = userId ? userId.toString() : (req.ip || "guest");
    let userSeed = userSessionSeeds.get(userKey);
    if (!userSeed || isRefresh || start === 1) {
      userSeed = Math.random();
      userSessionSeeds.set(userKey, userSeed);
    }

    // Page-level seed: always fresh so scroll pages never repeat the same ordering
    const pageSeedKey = `${userKey}_page${start}`;
    let pageSeed = userPageSeeds.get(pageSeedKey);
    if (!pageSeed || isRefresh) {
      pageSeed = Math.random();
      userPageSeeds.set(pageSeedKey, pageSeed);
      // Keep map lean: evict seeds older than 20 pages back
      const oldKey = `${userKey}_page${start - 20}`;
      userPageSeeds.delete(oldKey);
    }
    const stableSeed = userSeed;

    if (!global.settingJSON) {
      return res.status(200).json({ status: false, message: "Settings not found." });
    }

    // 1. Get User Data & Context for Personalization
    // Also kick off the user affinity profile computation in parallel.
    const [currentUser, affinityProfile] = await Promise.all([
      userId ? User.findById(userId).lean() : Promise.resolve(null),
      userId ? userAffinity.getUserInterestProfile(userId) : Promise.resolve(new Map()),
    ]);
    // Remove the duplicate User.findById below
    const _currentUserSkip = true; // sentinel — see restructured block
    if (userId && !currentUser) {
      return res.status(200).json({ status: false, message: "User not found." });
    }
    if (currentUser && currentUser.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by admin." });
    }
    const userCountry = currentUser ? (currentUser.country || "") : "";

    const followingList = userId ? await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId") : [];
    const followingStrings = new Set(followingList.map(id => id.toString()));

    // SAS: Get Mutual Follows (Followers who I also follow)
    const mutualFollowsList = userId && followingList.length > 0 ? await FollowerFollowing.find({ fromUserId: { $in: followingList }, toUserId: userId }).distinct("fromUserId") : [];
    const mutualFollowStrings = new Set(mutualFollowsList.map(id => id.toString()));

    //SAS: Get Interaction Depth (Users I liked/commented on recently) - Limit to last 30 days
    const thirtyDaysAgo = dayjs().subtract(30, 'day').toDate();
    const [recentLikes, recentComments] = userId ? await Promise.all([
      LikeHistoryOfPostOrVideo.find({ userId, createdAt: { $gte: thirtyDaysAgo } }).distinct("uploaderId"),
      PostOrVideoComment.find({ userId, createdAt: { $gte: thirtyDaysAgo } }).distinct("uploaderId")
    ]) : [[], []];
    const interactionDepthMap = new Map();
    [...recentLikes, ...recentComments].forEach(uploaderId => {
      const idStr = uploaderId.toString();
      interactionDepthMap.set(idStr, (interactionDepthMap.get(idStr) || 0) + 1);
    });

    const userInterestMap = new Map();
    if (currentUser && currentUser.interests) {
      currentUser.interests.forEach(interest => {
        userInterestMap.set(interest.hashTagId.toString(), interest.score);
      });
    }

    // Repetition Control: Get BOTH WatchHistory and VideoView records
    // AR 4.0: Increased strictly seen window to 24h, and Soft-Seen to 7 days
    const twentyFourHoursAgo = now.subtract(24, 'hour').toDate();
    const sevenDaysAgo = now.subtract(7, 'day').toDate();

    const [strictlyWatched, softWatched, videoReach, allWatched, allVideoReach, sleptCreatorsList] = userId ? await Promise.all([
      WatchHistory.find({ userId, createdAt: { $gte: twentyFourHoursAgo } }).distinct("videoId"),
      WatchHistory.find({ userId, createdAt: { $gte: sevenDaysAgo, $lt: twentyFourHoursAgo } }).distinct("videoId"),
      VideoReach.find({ userId, createdAt: { $gte: twentyFourHoursAgo } }).distinct("videoId"),
      WatchHistory.find({ userId }).distinct("videoId"), // All-time watched history
      VideoReach.find({ userId }).distinct("videoId"), // All-time reach history (includes paid contents)
      SleepCreator.find({ userId }).distinct("creatorId")
    ]) : [[], [], [], [], [], []];

    const strictlyWatchedIds = new Set([...strictlyWatched, ...videoReach].map(id => id.toString()));
    const softWatchedIds = new Set(softWatched.map(id => id.toString()));
    const allWatchedIds = new Set([...allWatched, ...allVideoReach].map(id => id.toString()));
    const sleptCreatorStrings = new Set(sleptCreatorsList.map(id => id.toString()));

    // ── Merge Redis-tracked seen IDs into DB-derived sets ──────────────────
    // redisSeen covers the "very recently shown" window not yet in WatchHistory
    redisSeen.forEach(id => {
      strictlyWatchedIds.add(id); // treat Redis-seen as strictly-seen
      allWatchedIds.add(id);
    });

    // --- POPULATE PERSONALIZED FIELDS & STRICT REPETITION FILTER ---
    const [userLikes, userSaves] = userId ? await Promise.all([
      LikeHistoryOfPostOrVideo.find({ userId }).distinct("videoId"),
      SavedVideo.find({ userId }).distinct("videoId")
    ]) : [[], []];
    const likedVideoIds = new Set(userLikes.map(id => id.toString()));
    const savedVideoIds = new Set(userSaves.map(id => id.toString()));

    // --- SOUND REUSE CONTEXT (NEW) ---
    // Get unique originalVideoIds from videos the user has liked or followed
    const [soundInteractions, followedSounds] = userId ? await Promise.all([
      Video.find({ _id: { $in: Array.from(likedVideoIds).map(id => new mongoose.Types.ObjectId(id)) } }).distinct("originalVideoId"),
      Video.find({ userId: { $in: followingList } }).distinct("originalVideoId")
    ]) : [[], []];
    const familiarSoundIds = new Set([...soundInteractions, ...followedSounds].filter(id => id).map(id => id.toString()));

    // 1.1 Freshness Filter (48h window for Refresh signals)
    const fortyEightHoursAgo = now.subtract(48, 'hour').toDate();
    const recentlyViewedIds = new Set();
    if (isRefresh && userId) {
      const recentlyReached = await VideoReach.find({ userId, createdAt: { $gte: fortyEightHoursAgo } }).distinct("videoId");
      recentlyReached.forEach(id => {
        const idStr = id.toString();
        recentlyViewedIds.add(idStr);
        strictlyWatchedIds.add(idStr); // FORCE EXCLUSION ON REFRESH
      });
    }

    // 2. Multi-Stage Pipeline: STAGE 1 - Candidate Retrieval
    let candidates = [];

    const isCacheable = ["forYou", "popular", "reelBattle"].includes(feedType);
    const cached = candidateCache.get(cacheKey);

    const matchCondition = {
      isBanned: false,
      showInFeed: { $ne: false },
      isProcessing: { $ne: true },
    };

    if (userId && sessionServedIds.size > 0) {
      const excludedObjectIds = Array.from(sessionServedIds)
        .map(id => { try { return new mongoose.Types.ObjectId(id); } catch (e) { return null; } })
        .filter(id => id !== null);
      if (excludedObjectIds.length > 0) {
        matchCondition._id = { $nin: excludedObjectIds };
      }
    }

    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
      matchCondition.categoryId = new mongoose.Types.ObjectId(categoryId);
    }

    if (isPlaylist) {
      // Home Feed: Exclude Video Reels. Return only Normal horizontal videos/posts (isReel: false) OR image carousels.
      matchCondition.$and = matchCondition.$and || [];
      matchCondition.$and.push({ $or: [{ isReel: false }, { type: "image_carousel" }] });
    } else {
      // Reels Feed: Only vertical video Reels. Exclude horizontal posts/videos and exclude image carousels.
      matchCondition.isReel = true;
      matchCondition.type = { $ne: "image_carousel" };
    }

    if (!global.settingJSON.isFakeData) {
      matchCondition.isFake = false;
    }

    if (feedType === "following") {
      matchCondition.userId = { $in: followingList, $ne: userId };
    }

    if (feedType === "reelBattle") {
      matchCondition.isReelBattle = true;
      const battleOr = [{ battleType: "open" }, { battleType: "1v1", battleStatus: { $ne: "waiting" } }];
      if (matchCondition.$and) {
        matchCondition.$and.push({ $or: battleOr });
      } else {
        matchCondition.$or = battleOr;
      }
    } else if (feedType !== "following") {
      const battleOr = [
        { isReelBattle: { $eq: false } },
        { isReelBattle: { $eq: true }, battleType: "open" },
        { isReelBattle: { $eq: true }, battleType: "1v1", battleStatus: { $ne: "waiting" } }
      ];
      if (matchCondition.$and) {
        matchCondition.$and.push({ $or: battleOr });
      } else {
        matchCondition.$or = battleOr;
      }
    }

    // Per-user candidate cache key — individual users get their own cache so
    // they don't share the same sorted pool and see repeated content.
    const perUserCacheKey = `${userKey}_${cacheKey}`;

    // Redis Feed List Caching (isRefresh / page = 1 vs Load More page > 1)
    let cachedFeedIds = null;
    if (userId && isCacheable) {
      if (isRefresh || start === 1) {
        // Invalidate user ranked feed cache
        await redisFeed.clearUserFeedCache(userId, cacheKey);
      } else {
        // Load more: retrieve next chunk of ranked post IDs from Redis list cache
        cachedFeedIds = await redisFeed.getCachedFeed(userId, start, limit, cacheKey);
      }
    }

    if (cachedFeedIds && cachedFeedIds.length > 0) {
      // Direct cache hit: Hydrate only these specific IDs from DB with full metrics
      const objectIds = cachedFeedIds.map(id => {
        try { return new mongoose.Types.ObjectId(id); } catch (e) { return null; }
      }).filter(id => id !== null);

      const hydrated = await Video.aggregate([
        { $match: { _id: { $in: objectIds } } },
        { $lookup: { from: "songs", localField: "songId", foreignField: "_id", as: "song" } },
        { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
        { $lookup: { from: "hashtags", localField: "hashTagId", foreignField: "_id", as: "hashTag" } },
        { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
        { $unwind: "$user" },
        { $lookup: { from: "postorvideocomments", localField: "_id", foreignField: "videoId", as: "totalComments" } },
        { $lookup: { from: "likehistoryofpostorvideos", localField: "_id", foreignField: "videoId", as: "totalLikes" } },
        {
          $project: {
            caption: 1, shareCount: 1, viewCount: 1, isFake: 1, videoImage: 1, images: 1, type: 1, poll: 1,
            songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
            userCountry: "$user.country",
            likeCount: { $size: "$totalLikes" },
            totalLikes: { $size: "$totalLikes" },
            commentCount: { $size: "$totalComments" },
            totalComments: { $size: "$totalComments" },
            isReel: 1, playlistId: 1, coins: 1,
            userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
            videoUrl720p: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1,
            playbackConfig: {
              autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] },
              loop: { $ifNull: ["$isReel", true] },
              isMuted: { $literal: true },
              preload: { $literal: false }
            }
          }
        }
      ]);

      // Sort according to cachedFeedIds order
      candidates = cachedFeedIds.map(id => hydrated.find(v => v._id.toString() === id.toString())).filter(v => v);
    }

    if (candidates.length === 0) {
      if (isCacheable && candidateCache.has(perUserCacheKey)) {
        const cachedEntry = candidateCache.get(perUserCacheKey);
        if ((now.valueOf() - cachedEntry.timestamp < CACHE_TTL) && !isRefresh) {
          candidates = [...cachedEntry.data];
        }
      }
    }

    // Shared inline $project and $lookup stages for candidate fetching & backfilling
    const lookupStages = [
      { $lookup: { from: "songs", localField: "songId", foreignField: "_id", as: "song" } },
      { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "hashtags", localField: "hashTagId", foreignField: "_id", as: "hashTag" } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      {
        $lookup: {
          from: "playlists",
          localField: "playlistId",
          foreignField: "_id",
          as: "playlist"
        }
      },
      { $unwind: { path: "$playlist", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "challengerId",
          foreignField: "_id",
          as: "challengerUser"
        }
      },
      { $unwind: { path: "$challengerUser", preserveNullAndEmptyArrays: true } },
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
          from: "battlevotes",
          let: { videoId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$videoId", "$$videoId"] },
                    { $eq: ["$userId", userId] }
                  ]
                }
              }
            }
          ],
          as: "userVote"
        }
      },
      { $unwind: { path: "$userVote", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "postorvideocomments", localField: "_id", foreignField: "videoId", as: "totalComments" } },
      { $lookup: { from: "likehistoryofpostorvideos", localField: "_id", foreignField: "videoId", as: "totalLikes" } },
    ];

    const projectStage = {
      $project: {
        caption: 1, shareCount: 1, viewCount: 1, isFake: 1, videoImage: 1,
        images: 1, type: 1, poll: 1, aspectRatio: 1,
        songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
        userCountry: "$user.country",
        likeCount: { $size: "$totalLikes" },
        totalLikes: { $size: "$totalLikes" },
        commentCount: { $size: "$totalComments" },
        totalComments: { $size: "$totalComments" },
        isReelBattle: "$isReelBattle", battleType: 1, battleStatus: 1, battleEndTime: 1,
        originalVideoId: 1, isOriginalSound: 1, isReel: 1,
        challengerId: 1, challengerVideoUrl: 1, challengerVideoUrlMedium: 1,
        challengerVideoUrlLow: 1, challengerVideoImage: 1, challengerCaption: 1,
        creatorVotes: 1, challengerVotes: 1,
        playlistId: 1, coins: 1,
        playlistTitle: "$playlist.title",
        playlistCoins: "$playlist.coins",
        isVoted: { $cond: { if: "$userVote", then: true, else: false } },
        votedFor: { $ifNull: ["$userVote.votedFor", ""] },
        challengerName: { $ifNull: ["$challengerUser.name", ""] },
        challengerUserName: { $ifNull: ["$challengerUser.userName", ""] },
        challengerUserImage: { $ifNull: ["$challengerUser.image", ""] },
        challengerIsVerified: { $ifNull: ["$challengerUser.isVerified", false] },
        userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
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
                    else: { $ifNull: ["$user.userName", "Creator"] }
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
                else: { $ifNull: ["$user.userName", { $ifNull: ["$user.name", "Creator"] }] }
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
                    else: { $ifNull: ["$user.userName", "Creator"] }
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
                else: { $ifNull: ["$user.userName", "Creator"] }
              }
            }
          }
        },
        songImage: { $ifNull: ["$song.songImage", "$user.image"] },
        hashTag: "$hashTag.hashTag",
        videoUrl720p: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1,
        totalComments: { $size: "$totalComments" },
        totalLikes: { $size: "$totalLikes" },
        feedType: { $ifNull: ["$type", "video"] },
        id: "$_id",
        playbackConfig: {
          autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] },
          loop: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] },
          isMuted: { $literal: true },
          preload: { $literal: false }
        }
      }
    };

    if (candidates.length === 0) {
      // Two-pass candidate strategy:
      // Pass A — $sample: truly random wide slice (guarantees variety on every request)
      // Pass B — $sort by createdAt desc: ensures newest content always gets a chance
      // We merge both pools then deduplicate by _id before scoring.
      const SAMPLE_SIZE = 1500;
      const RECENT_SIZE = 1500;

      const [sampledRaw, recentRaw] = await Promise.all([
        Video.aggregate([
          { $match: matchCondition },
          { $sample: { size: SAMPLE_SIZE } }, // True random sample — different every call
          ...lookupStages,
          { $project: projectStage.$project },
        ]),
        Video.aggregate([
          { $match: matchCondition },
          { $sort: { createdAt: -1 } }, // Newest content always represented
          { $limit: RECENT_SIZE },
          ...lookupStages,
          { $project: projectStage.$project },
        ]),
      ]);

      // Merge and deduplicate by _id
      const seenMerge = new Set();
      candidates = [];
      for (const v of [...sampledRaw, ...recentRaw]) {
        const vid = v._id.toString();
        if (!seenMerge.has(vid)) {
          seenMerge.add(vid);
          candidates.push(v);
        }
      }

      if (isCacheable) {
        candidateCache.set(perUserCacheKey, { data: candidates, timestamp: now.valueOf() });
      }
    }

    // ── Candidate Backfilling & Pool Minimums ──
    // Set a minimum candidate pool threshold of 50 items before scoring
    if (candidates.length < 50) {
      console.log(`[getAllVideos] Candidate pool low (${candidates.length}). Initiating backfilling...`);
      // Expand query window to older posts (fetch posts up to 72 hours or 7 days old)
      const sevenDaysAgo = now.subtract(7, 'day').toDate();
      const backfillCondition = {
        ...matchCondition,
        createdAt: { $gte: sevenDaysAgo }
      };

      const currentCandidateIds = new Set(candidates.map(c => c._id.toString()));
      if (currentCandidateIds.size > 0) {
        const objectIds = Array.from(currentCandidateIds).map(id => new mongoose.Types.ObjectId(id));
        if (backfillCondition._id) {
          if (backfillCondition._id.$nin) {
            backfillCondition._id = { $nin: [...backfillCondition._id.$nin, ...objectIds] };
          } else {
            backfillCondition._id = { $nin: objectIds };
          }
        } else {
          backfillCondition._id = { $nin: objectIds };
        }
      }

      try {
        const backfilledCandidates = await Video.aggregate([
          { $match: backfillCondition },
          { $sample: { size: 100 } }, // trend/randomized seed sampling to backfill pool
          ...lookupStages,
          { $project: projectStage.$project }
        ]);

        candidates.push(...backfilledCandidates);
        console.log(`[getAllVideos] Backfilled candidate pool to ${candidates.length} items.`);
      } catch (backfillErr) {
        console.error("Candidate backfilling failed:", backfillErr);
      }
    }


    // --- PURCHASE HISTORY FOR MONETIZATION (NEW) ---
    const [purchasedVideoIds, purchasedPlaylistIds] = userId ? await Promise.all([
      History.find({ userId, type: HISTORY_TYPE.VIDEO_WATCH_PURCHASE }).distinct("videoId"),
      History.find({ userId, type: HISTORY_TYPE.PLAYLIST_PURCHASE }).distinct("reason")
    ]) : [[], []];

    const purchasedVideoSet = new Set(purchasedVideoIds.map(id => id.toString()));
    const purchasedPlaylistSet = new Set(purchasedPlaylistIds.map(id => id.toString()));

    // Fetch deep-linked video if not present in candidates list, or move it to front if already present
    if (req.query.videoId) {
      const targetId = req.query.videoId.trim();
      if (mongoose.Types.ObjectId.isValid(targetId)) {
        const isAlreadyInCandidates = candidates.some(c => c._id && c._id.toString() === targetId);
        if (isAlreadyInCandidates) {
          const idx = candidates.findIndex(c => c._id && c._id.toString() === targetId);
          if (idx > 0) {
            const [targetVideo] = candidates.splice(idx, 1);
            candidates.unshift(targetVideo);
            console.log(`Deep Link: Moved existing video ${targetId} to the front of feed.`);
          }
        } else {
          try {
            const targetVideoArr = await Video.aggregate([
              { $match: { _id: new mongoose.Types.ObjectId(targetId), isBanned: false, showInFeed: { $ne: false }, isProcessing: { $ne: true } } },
              { $lookup: { from: "songs", localField: "songId", foreignField: "_id", as: "song" } },
              { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
              { $lookup: { from: "hashtags", localField: "hashTagId", foreignField: "_id", as: "hashTag" } },
              { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
              { $unwind: "$user" },
              { $lookup: { from: "playlists", localField: "playlistId", foreignField: "_id", as: "playlist" } },
              { $unwind: { path: "$playlist", preserveNullAndEmptyArrays: true } },
              { $lookup: { from: "users", localField: "challengerId", foreignField: "_id", as: "challengerUser" } },
              { $unwind: { path: "$challengerUser", preserveNullAndEmptyArrays: true } },
              { $lookup: { from: "videos", localField: "originalVideoId", foreignField: "_id", as: "originalVideo" } },
              { $unwind: { path: "$originalVideo", preserveNullAndEmptyArrays: true } },
              { $lookup: { from: "users", localField: "originalVideo.userId", foreignField: "_id", as: "originalCreator" } },
              { $unwind: { path: "$originalCreator", preserveNullAndEmptyArrays: true } },
              { $lookup: { from: "battlevotes", let: { videoId: "$_id" }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$videoId", "$$videoId"] }, { $eq: ["$userId", userId] }] } } }], as: "userVote" } },
              { $unwind: { path: "$userVote", preserveNullAndEmptyArrays: true } },
              { $lookup: { from: "postorvideocomments", localField: "_id", foreignField: "videoId", as: "totalComments" } },
              { $lookup: { from: "likehistoryofpostorvideos", localField: "_id", foreignField: "videoId", as: "totalLikes" } },
              {
                $project: {
                  caption: 1, shareCount: 1, viewCount: 1, isFake: 1, videoImage: 1, images: 1, type: 1, poll: 1,
                  songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
                  userCountry: "$user.country",
                  likeCount: { $size: "$totalLikes" },
                  commentCount: { $size: "$totalComments" },
                  isReelBattle: { $literal: false }, battleType: 1, battleStatus: 1, battleEndTime: 1,
                  remainingSeconds: {
                    $cond: {
                      if: { $and: ["$isReelBattle", "$battleEndTime"] },
                      then: { $max: [0, { $floor: { $divide: [{ $subtract: ["$battleEndTime", new Date()] }, 1000] } }] },
                      else: 0
                    }
                  },
                  originalVideoId: 1, isOriginalSound: 1,
                  challengerId: 1, challengerVideoUrl: 1, challengerVideoUrlMedium: 1, challengerVideoUrlLow: 1, challengerVideoImage: 1, challengerCaption: 1,
                  creatorVotes: 1, challengerVotes: 1, playlistId: 1, coins: 1, playlistTitle: "$playlist.title", playlistCoins: "$playlist.coins",
                  isReel: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] },
                  isVoted: { $cond: { if: "$userVote", then: true, else: false } },
                  votedFor: { $ifNull: ["$userVote.votedFor", ""] },
                  challengerName: { $ifNull: ["$challengerUser.name", ""] }, challengerUserName: { $ifNull: ["$challengerUser.userName", ""] }, challengerUserImage: { $ifNull: ["$challengerUser.image", ""] }, challengerIsVerified: { $ifNull: ["$challengerUser.isVerified", false] },
                  shareLink: {
                    $cond: {
                      if: { $ne: ["$playlistId", null] },
                      then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/l/", { $toString: "$playlistId" }] },
                      else: {
                        $cond: {
                          if: {
                            $and: [
                              { $in: ["$type", ["post", "poll", "text", "image_carousel"]] },
                              { $or: [{ $eq: ["$videoUrl", null] }, { $eq: ["$videoUrl", ""] }] }
                            ]
                          },
                          then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/p/", { $toString: "$_id" }] },
                          else: {
                            $cond: {
                              if: { $eq: [{ $ifNull: ["$isReel", true] }, false] },
                              then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/v/", { $toString: "$_id" }] },
                              else: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/reel/", { $toString: "$_id" }] }
                            }
                          }
                        }
                      }
                    }
                  },
                  userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
                  audioName: { $cond: { if: { $ne: ["$songId", null] }, then: { $ifNull: ["$song.songTitle", "Music"] }, else: { $concat: ["Original Sound - @", { $cond: { if: { $ne: ["$originalVideoId", null] }, then: { $ifNull: ["$originalCreator.userName", "Unknown"] }, else: { $ifNull: ["$user.userName", "Creator"] } } }] } } },
                  audioArtist: { $cond: { if: { $ne: ["$songId", null] }, then: { $ifNull: ["$song.singerName", "Unknown Artist"] }, else: { $cond: { if: { $ne: ["$originalVideoId", null] }, then: { $ifNull: ["$originalCreator.userName", { $ifNull: ["$originalCreator.name", "Unknown"] }] }, else: { $ifNull: ["$user.userName", { $ifNull: ["$user.name", "Creator"] }] } } } } },
                  originalVideoUrl: "$originalVideo.videoUrl", songLink: "$song.songLink", songTitle: { $cond: { if: { $ne: ["$songId", null] }, then: "$song.songTitle", else: { $concat: ["Original Sound - @", { $cond: { if: { $ne: ["$originalVideoId", null] }, then: { $ifNull: ["$originalCreator.userName", "Unknown"] }, else: { $ifNull: ["$user.userName", "Creator"] } } }] } } },
                  singerName: { $cond: { if: { $ne: ["$songId", null] }, then: "$song.singerName", else: { $cond: { if: { $ne: ["$originalVideoId", null] }, then: { $ifNull: ["$originalCreator.userName", "Unknown"] }, else: { $ifNull: ["$user.userName", "Creator"] } } } } },
                  songImage: { $ifNull: ["$song.songImage", "$user.image"] },
                  hashTag: "$hashTag.hashTag", videoUrl720p: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1,
                  totalComments: { $size: "$totalComments" },
                  totalLikes: { $size: "$totalLikes" },
                  commentCount: { $size: "$totalComments" },
                  likeCount: { $size: "$totalLikes" },
                  feedType: { $ifNull: ["$type", "video"] }, id: "$_id",
                  playbackConfig: { autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] }, loop: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] }, isMuted: { $literal: true }, preload: { $literal: false } }
                }
              }
            ]);
            if (targetVideoArr && targetVideoArr.length > 0) {
              candidates.unshift(targetVideoArr[0]);
            }
          } catch (e) {
            console.error("DeepLink aggregation failed:", e);
          }
        }
      }
    }

    candidates = candidates.filter(video => {
      // Bypass filters for the deep-linked video
      if (req.query.videoId && video._id && video._id.toString() === req.query.videoId.toString()) {
        return true;
      }
      // Exclude Self
      if (userId && video.userId.toString() === userId.toString()) return false;
      // Exclude Slept Creators with 95% probability
      if (userId && sleptCreatorStrings.has(video.userId.toString())) {
        const hash = (video._id.toString() + userId.toString()).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const rand = (hash % 100) / 100;
        if (rand > 0.05) { // 95% reduction in probability
          return false;
        }
      }
      // AR 4.0: Strict 24h Filter
      if (strictlyWatchedIds.has(video._id.toString())) return false;
      if (seenIds.has(video._id.toString())) return false;
      return true;
    }).map(video => {
      const isPlaylistPurchased = video.playlistId && purchasedPlaylistSet.has(video.playlistId.toString());
      const isVideoPurchased = purchasedVideoSet.has(video._id.toString());
      const isOwner = userId && video.userId.toString() === userId.toString();

      // A video is locked if it has coins > 0 AND (not purchased as video AND not purchased as playlist) AND not owner
      const isLocked = video.coins > 0 && !isVideoPurchased && !isPlaylistPurchased && !isOwner;

      return {
        ...video,
        isLike: likedVideoIds.has(video._id.toString()),
        isSaved: savedVideoIds.has(video._id.toString()),
        isLocked,
        isPlaylistPurchased
      };
    });

    // --- FALLBACK LOGIC 4.0: Intelligent Recovery ---
    if (candidates.length < limit && userId) {
      console.log(`[AR-4.0] Pool low (${candidates.length}). Adding soft-seen recovery...`);
      let allCandidates = isCacheable && cached ? cached.data : candidates;
      if (allCandidates.length === 0) {
        try {
          allCandidates = await Video.aggregate([
            { $match: matchCondition },
            { $sort: { createdAt: -1 } },
            { $limit: 1000 },
            { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
            { $unwind: "$user" },
            { $lookup: { from: "postorvideocomments", localField: "_id", foreignField: "videoId", as: "totalComments" } },
            { $lookup: { from: "likehistoryofpostorvideos", localField: "_id", foreignField: "videoId", as: "totalLikes" } },
            {
              $project: {
                caption: 1, shareCount: 1, viewCount: 1, isFake: 1, videoImage: 1,
                images: 1, type: 1, poll: 1,
                songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
                userCountry: "$user.country",
                isReel: 1, playlistId: 1, coins: 1,
                userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
                videoUrl720p: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1,
                likeCount: { $size: "$totalLikes" },
                totalLikes: { $size: "$totalLikes" },
                commentCount: { $size: "$totalComments" },
                totalComments: { $size: "$totalComments" }
              }
            }
          ]);
        } catch (dbErr) {
          console.error("Failed to fetch recovery base:", dbErr);
        }
      }

      // Filter for reels seen 24h-7d ago OR reels viewed but not in the strict 24h exclusion
      const recoveryPool = allCandidates.filter(video => {
        if (userId && video.userId.toString() === userId.toString()) return false;
        // Don't add if already in candidates
        if (candidates.some(c => c._id.toString() === video._id.toString())) return false;
        // Don't recovery if recently displayed in the last 15 items (prevents immediate loops)
        if (strictSeenIds.has(video._id.toString())) return false;
        // Allow soft-watched or even older watched if desperate
        return true;
      }).map(video => {
        const isPlaylistPurchased = video.playlistId && purchasedPlaylistSet.has(video.playlistId.toString());
        const isVideoPurchased = purchasedVideoSet.has(video._id.toString());
        const isOwner = userId && video.userId.toString() === userId.toString();
        const isLocked = video.coins > 0 && !isVideoPurchased && !isPlaylistPurchased && !isOwner;

        return {
          ...video,
          isLike: likedVideoIds.has(video._id.toString()),
          isSaved: savedVideoIds.has(video._id.toString()),
          isLocked,
          isPlaylistPurchased,
          isRecovery: true
        };
      });

      candidates.push(...recoveryPool);
    }
    // --------------------------------------------------------------------------------------------


    // 2.1 Fetch Active Live Streams from followed creators
    const activeLives = await User.aggregate([
      {
        $match: {
          isBlock: false,
          isLive: true,
          _id: { $in: followingList }
        }
      },
      {
        $lookup: {
          from: "liveusers",
          localField: "_id",
          foreignField: "userId",
          as: "liveUser"
        }
      },
      { $unwind: "$liveUser" },
      {
        $lookup: {
          from: "livehistories",
          localField: "liveUser.liveHistoryId",
          foreignField: "_id",
          as: "liveHistory"
        }
      },
      { $unwind: { path: "$liveHistory", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: "$liveUser._id", // LiveUser ID
          userId: "$_id",
          name: 1,
          userName: 1,
          userImage: "$image",
          videoImage: "$image", // Display creator profile image instead of video in feed
          isVerified: { $ifNull: ["$isVerified", false] },
          videoUrl: { $ifNull: ["$liveUser.videoUrl", ""] },
          videoUrlMedium: { $ifNull: ["$liveUser.videoUrl", ""] },
          videoUrlLow: { $ifNull: ["$liveUser.videoUrl", ""] },
          isLiveStream: { $literal: true }, // Discriminator
          viewCount: { $ifNull: ["$liveUser.view", 0] },
          totalLikes: { $ifNull: ["$liveHistory.totalHearts", 0] },
          totalComments: { $ifNull: ["$liveHistory.totalLiveChat", 0] },
          shareCount: { $literal: 0 },
          createdAt: { $ifNull: ["$liveUser.createdAt", "$$NOW"] },
          userCountry: { $ifNull: ["$country", ""] },
          viewerEntryCost: { $ifNull: ["$liveUser.viewerEntryCost", 0] },
          speakerEntryCost: { $ifNull: ["$liveUser.speakerEntryCost", 0] },
          liveHistoryId: "$liveUser.liveHistoryId",
          isReelBattle: { $literal: false },
          isLike: { $literal: false },
          feedType: { $literal: "live" },
          id: "$liveUser._id"
        }
      }
    ]);

    candidates.push(...activeLives);

    // 3. STAGE 2 - Scoring Engine (delegates to feedScoring util)
    let scoredVideos = candidates.map(video => {
      // Safely merge Mongoose document properties with virtual/aggregated fields
      const doc = video._doc ? { ...video._doc, ...video } : video;
      const hoursOld = now.diff(dayjs(doc.createdAt), 'hour');
      const isFollowing = followingStrings.has(doc.userId.toString());
      const isMutual = mutualFollowStrings.has(doc.userId.toString());
      const affinityMul = userAffinity.getAffinityMultiplier(doc, affinityProfile);

      const finalScore = calculatePostScore(doc, {
        feedType,
        hoursOld,
        isFollowing,
        isMutual,
        isRefresh,
        interactionDepthMap,
        softWatchedIds,
        allWatchedIds,
        recentlyViewedIds,
        familiarSoundIds,
        userCountry,
        pageSeed,
        affinityMultiplier: affinityMul,
        seenIdsArray,
      }) - (sleptCreatorStrings.has(doc.userId.toString()) ? 900000000 : 0);


      const remainingSeconds = doc.battleEndTime ? Math.max(0, Math.floor((new Date(doc.battleEndTime).getTime() - Date.now()) / 1000)) : 0;

      return {
        ...doc,
        isFollowing, // Attach actual following status
        isLike: likedVideoIds.has(doc._id.toString()),
        isSaved: savedVideoIds.has(doc._id.toString()),
        score: finalScore,
        time: getTimeString(doc.createdAt, now),
        remainingSeconds
      };
    });

    // 4. STAGE 3 - Ranking & Creator Diversity (via feedScoring util)
    scoredVideos.sort((a, b) => b.score - a.score);

    // Creator interleaver: no more than 2 consecutive posts from the same creator.
    // Replaces the old hand-rolled while-loop for DRY code and correctness.
    const finalRankedVideos = interleaveCreators(scoredVideos, 2);

    let allVideos = finalRankedVideos;

    // Dynamic Video Priority (e.g. from DeepLink)
    if (req.query.videoId) {
      const targetIndex = allVideos.findIndex(v => v._id && v._id.toString() === req.query.videoId);
      if (targetIndex !== -1) {
        const [target] = allVideos.splice(targetIndex, 1);
        allVideos.unshift(target);
      }
    }

    // --- ADSENSE 2.0: Fetch & Inject Ads ---
    const fetchAds = async (count = 10) => {
      const twoHoursAgo = now.subtract(2, 'hour').toDate();
      // 2-hour Ad Deduplication: Get recently viewed ads
      const recentAds = userId ? await VideoView.find({
        userId,
        isAd: true,
        createdAt: { $gte: twoHoursAgo }
      }).distinct("videoId") : [];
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
            "campaign.targetCountries": {
              $in: [new RegExp(currentUser ? currentUser.country || "Global" : (req.query.country || "Global"), "i")]
            },
            // SAS: Add Gender and Interest Targeting
            $and: [
              {
                $or: [
                  { "campaign.targetGenders": { $size: 0 } },
                  { "campaign.targetGenders": { $in: [currentUser ? currentUser.gender : (req.query.gender || null)] } }
                ]
              },
              {
                $or: [
                  { "campaign.targetInterests": { $size: 0 } },
                  { "campaign.targetInterests": { $in: (currentUser && currentUser.interests) ? currentUser.interests.map(i => i.hashTagId) : [] } }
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
            caption: 1, videoImage: 1, images: 1, type: 1, videoUrl720p: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1, shareCount: 1, viewCount: 1,
            userId: "$user._id", name: "$user.name", userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
            songTitle: "$song.songTitle", songImage: "$song.songImage", singerName: "$song.singerName",
            categoryId: 1, // Required for contextual matching
            isAd: { $literal: true },
            feedType: { $literal: "ad" },
            ctaLabel: "$campaign.ctaLabel",
            ctaLink: "$campaign.ctaLink",
            ctaButtonStyle: "$campaign.ctaButtonStyle",
            campaignId: "$campaign._id"
          }
        }
      ]);
    };

    let activeAds = [];
    if (global.settingJSON.adsEnabled !== false || global.settingJSON.internalAdsEnabled !== false) {
      activeAds = await fetchAds(15); // Fetch more for variety and re-looping support
    }

    // Inject ads into the organic feed
    let finalFeed = injectAds(allVideos, activeAds, currentUser, "video");

    const startIndex = seenIdsArray.length > 0 ? 0 : (start - 1) * limit;

    let paginatedData = [];
    if (finalFeed.length > 0) {
      // Clean non-looping slice of the calculated feed
      paginatedData = finalFeed.slice(startIndex, startIndex + limit);
    }

    // Auto-recovery: If we ran out of unseen feed items, reset the session served list to allow recycling older ones
    if ((paginatedData.length === 0 || paginatedData.length < limit) && userId) {
      console.log(`[getAllVideos] Feed pool reached end or low (${paginatedData.length}/${limit}) for user ${userId}. Resetting session served IDs to restart feed loop...`);
      await feedSession.clearSession(userId);
      // Re-slice from the full feed starting back at page 1 indices to guarantee infinite loop content
      const additionalNeeded = limit - paginatedData.length;
      const recyclePool = finalFeed.slice(0, additionalNeeded);
      paginatedData.push(...recyclePool);
    }

    // --- SHORTS BETA SHELF INJECTION ---
    try {
      if (isPlaylist && start === 1) {
        const shelfMatchCondition = {
          isReel: true,
          isBanned: false,
          showInFeed: { $ne: false },
          isProcessing: { $ne: true }
        };
        if (!global.settingJSON.isFakeData) {
          shelfMatchCondition.isFake = false;
        }

        const seenObjectIds = Array.from(seenIds).map(id => {
          try { return new mongoose.Types.ObjectId(id); } catch (e) { return null; }
        }).filter(id => id !== null);

        if (seenObjectIds.length > 0) {
          const remainingReelsCount = await Video.countDocuments({
            ...shelfMatchCondition,
            _id: { $nin: seenObjectIds }
          });
          if (remainingReelsCount >= 8) {
            shelfMatchCondition._id = { $nin: seenObjectIds };
          } else {
            const strictSeenObjectIds = Array.from(strictSeenIds).map(id => {
              try { return new mongoose.Types.ObjectId(id); } catch (e) { return null; }
            }).filter(id => id !== null);
            if (strictSeenObjectIds.length > 0) {
              shelfMatchCondition._id = { $nin: strictSeenObjectIds };
            }
          }
        }

        // Retrieve popular & fresh reels for the shelf with randomized sampling for maximum variety
        const reelCandidates = await Video.aggregate([
          { $match: shelfMatchCondition },
          { $sort: { viewCount: -1, createdAt: -1 } },
          { $limit: 100 },
          { $sample: { size: 40 } }, // Fetch up to 40 items for multiple shelves
          { $lookup: { from: "songs", localField: "songId", foreignField: "_id", as: "song" } },
          { $unwind: { path: "$song", preserveNullAndEmptyArrays: true } },
          { $lookup: { from: "hashtags", localField: "hashTagId", foreignField: "_id", as: "hashTag" } },
          { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
          { $unwind: "$user" },
          {
            $lookup: {
              from: "playlists",
              localField: "playlistId",
              foreignField: "_id",
              as: "playlist"
            }
          },
          { $unwind: { path: "$playlist", preserveNullAndEmptyArrays: true } },
          { $lookup: { from: "postorvideocomments", localField: "_id", foreignField: "videoId", as: "totalComments" } },
          { $lookup: { from: "likehistoryofpostorvideos", localField: "_id", foreignField: "videoId", as: "totalLikes" } },
          {
            $project: {
              caption: 1, shareCount: 1, viewCount: 1, isFake: 1, videoImage: 1,
              images: 1, type: 1,
              songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
              userCountry: "$user.country", likeCount: 1, commentCount: 1,
              originalVideoId: 1, isOriginalSound: 1,
              playlistId: 1, coins: 1,
              playlistTitle: "$playlist.title",
              playlistCoins: "$playlist.coins",
              isReel: { $literal: true },
              userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
              hashTag: "$hashTag.hashTag", videoUrl720p: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1,
              totalComments: { $size: "$totalComments" },
              feedType: { $literal: "video" },
              id: "$_id",
              playbackConfig: {
                autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] },
                loop: { $literal: true },
                isMuted: { $literal: true },
                preload: { $literal: false }
              }
            }
          }
        ]);

        const shelfReels = reelCandidates.map(video => {
          const isPlaylistPurchased = video.playlistId && purchasedPlaylistSet.has(video.playlistId.toString());
          const isVideoPurchased = purchasedVideoSet.has(video._id.toString());
          const isOwner = userId && video.userId.toString() === userId.toString();
          const isLocked = video.coins > 0 && !isVideoPurchased && !isPlaylistPurchased && !isOwner;

          // Select quality
          const shouldForceHD = !automatic;
          const { videoUrl: selectedUrl } = selectVideoQuality(video, networkSpeed, dataSaver, (currentUser && currentUser.force720pHD) || shouldForceHD);

          return {
            ...video,
            videoUrl: selectedUrl,
            isLike: likedVideoIds.has(video._id.toString()),
            isLocked,
            isPlaylistPurchased,
            formattedViewCount: formatCount(video.viewCount || 0),
            formattedLikeCount: formatCount(video.likeCount || 0),
            formattedCommentCount: formatCount(video.commentCount || 0),
            time: getTimeString(video.createdAt, now)
          };
        });

        if (shelfReels.length > 0) {
          const reelsPerShelf = 8;
          let shelfIndex = 0;
          let currentPosition = 0;

          const minIndex = 1;
          const maxIndex = Math.min(3, paginatedData.length);

          while (currentPosition < paginatedData.length && shelfIndex < 1 && (shelfIndex * reelsPerShelf) < shelfReels.length) {
            let spacing;
            if (shelfIndex === 0) {
              const seedValue = Math.floor(Math.random() * 100);
              spacing = minIndex + (seedValue % (maxIndex - minIndex + 1));
            } else {
              spacing = 6 + (Math.floor(Math.random() * 100) % 5); // spacing of 6 to 10 items
            }

            currentPosition += spacing;
            if (currentPosition > paginatedData.length) {
              break;
            }

            const chunk = shelfReels.slice(shelfIndex * reelsPerShelf, (shelfIndex + 1) * reelsPerShelf);
            if (chunk.length > 0) {
              const shortsShelfItem = {
                id: `shorts_shelf_${start}_${shelfIndex}_${userId ? userId.toString() : "guest"}_${Math.floor(Math.random() * 1000)}`,
                feedType: "shorts_shelf",
                reels: chunk
              };
              paginatedData.splice(currentPosition, 0, shortsShelfItem);
              currentPosition++; // adjust index because we added an element
            }
            shelfIndex++;
          }
        }
      }
    } catch (shelfError) {
      console.error("Error injecting shorts shelf:", shelfError);
    }

    // --- PROFILE RECOMMENDATIONS INJECTION (REVAMPED) ---
    try {
      const coords = (req.query.lat && req.query.long) ? { lat: req.query.lat, long: req.query.long } : null;

      // Inject on Page 1 ALWAYS, specifically after the 5th video (index 5)
      const shouldInject = start === 1;

      if (shouldInject && paginatedData.length > 5) {
        const recommendations = await RecommendationService.getProfileRecommendations(userId, followingList, 10, coords); // Initial 10

        if (recommendations.length > 0) {
          const recListItem = {
            id: "rec_list_" + Date.now(),
            feedType: "profile_recommendation_list",
            profiles: recommendations,
            pagination: {
              page: 1,
              limit: 10,
              hasMore: recommendations.length >= 10 // Approximate check for initial injection
            }
          };

          // Inject at index 5 (after 5 reels)
          paginatedData.splice(5, 0, recListItem);
        }
      }
    } catch (recError) {
      console.error("Error injecting profile recommendation:", recError);
    }
    // -----------------------------------------------

    // Logic to naturally signal end of pool if ever reached (rare with 2500 cap)
    if (paginatedData.length === 0 && finalFeed.length > 0) {
      console.log(`[SIE-2.0] Feed pool end reached for user ${userId}.`);
    }

    // --- ADAPTIVE QUALITY SELECTION (AQS) ---
    // Select video quality based on networkSpeed and dataSaver settings

    const getRelativeTime = (createdAt) => {
      if (!createdAt) return "";
      const createdDate = new Date(createdAt);
      const now = new Date();
      const diffMs = now - createdDate;
      if (isNaN(diffMs) || diffMs < 0) return "now";

      const diffSecs = Math.floor(diffMs / 1000);
      const diffMins = Math.floor(diffSecs / 60);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);
      const diffWeeks = Math.floor(diffDays / 7);
      const diffMonths = Math.floor(diffDays / 30);
      const diffYears = Math.floor(diffDays / 365);

      if (diffSecs < 60) {
        return "now";
      } else if (diffMins < 60) {
        return `${diffMins} minutes ago`;
      } else if (diffHours < 24) {
        return `${diffHours} hours ago`;
      } else if (diffDays < 7) {
        if (diffDays === 1) return "day ago";
        return `${diffDays} days ago`;
      } else if (diffDays < 30) {
        if (diffWeeks === 1) return "1 week ago";
        return `${diffWeeks} weeks ago`;
      } else if (diffDays < 365) {
        if (diffMonths === 1) return "1 month ago";
        return `${diffMonths} months ago`;
      } else {
        if (diffYears === 1) return "a year ago";
        return `${diffYears} years ago`;
      }
    };

    // Apply quality selection to all paginated items
    const optimizedData = paginatedData.map(item => {
      // 1. Handle Recommendations & Shorts Shelf
      if (item.feedType === "profile_recommendation_list" || item.feedType === "shorts_shelf") {
        return item;
      }

      // 2. Handle Ads (Internal ads might need quality selection if they have these fields)
      if (item.isAd && item.adType === "ADMOB") {
        return item; // AdMob placeholders don't need quality selection
      }

      // 3. Handle Videos (Organic & Live) & Internal Ads
      // Default to adaptive selection based on networkSpeed/dataSaver
      const shouldForceHD = automatic === false && req.query.networkSpeed === undefined && (currentUser && currentUser.force720pHD);
      const { videoUrl: selectedUrl, selectedQuality } = selectVideoQuality(item, networkSpeed, dataSaver, shouldForceHD);

      // Legacy Media Resolver / Zero-Flicker Layout resolution
      let mediaWidth = item.width || 0;
      let mediaHeight = item.height || 0;
      let mediaAspectRatio = item.aspectRatio || 0;

      if (!mediaAspectRatio || mediaAspectRatio <= 0) {
        if (item.isReel === true || item.feedType === "reel") {
          mediaAspectRatio = 0.5625; // 9:16 vertical ratio
          mediaWidth = 1080;
          mediaHeight = 1920;
        } else if (item.type === "image_carousel" || (item.images && item.images.length > 0)) {
          mediaAspectRatio = 1.0; // 1:1 square ratio
          mediaWidth = 1080;
          mediaHeight = 1080;
        } else if (item.type === "post") {
          mediaAspectRatio = 0.8; // 4:5 post card ratio
          mediaWidth = 1080;
          mediaHeight = 1350;
        } else {
          mediaAspectRatio = 1.7778; // 16:9 standard landscape
          mediaWidth = 1920;
          mediaHeight = 1080;
        }
      }

      // Primary URL based on network speed or user preference
      const result = {
        ...item,
        id: item.id || item._id, // Ensure id field exists
        videoUrl: selectedUrl,
        videoUrl720p: item.videoUrl720p,
        videoUrlMedium: item.videoUrlMedium,
        videoUrlLow: item.videoUrlLow,
        poll: sanitizePoll(item.poll, userId),
        time: getRelativeTime(item.createdAt),
        likeCount: typeof item.likeCount === "number" ? item.likeCount : (item.totalLikes || 0),
        totalLikes: typeof item.likeCount === "number" ? item.likeCount : (item.totalLikes || 0),
        commentCount: typeof item.commentCount === "number" ? item.commentCount : (item.totalComments || 0),
        totalComments: typeof item.commentCount === "number" ? item.commentCount : (item.totalComments || 0),
        shareCount: item.shareCount || 0,
        viewCount: item.viewCount || 0,
        isLike: likedVideoIds.has((item._id || item.id).toString()),
        isSaved: savedVideoIds.has((item._id || item.id).toString()),
        width: mediaWidth,
        height: mediaHeight,
        aspectRatio: mediaAspectRatio
      };

      // Apply preloading hint based on position
      if (result.playbackConfig) {
        const itemIndex = paginatedData.indexOf(item);
        const globalIndex = startIndex + itemIndex;
        const preloadDepth = global.settingJSON.preloadDepth || 3;

        // Items in current page and next few are marked for preloading
        result.playbackConfig.preload = (itemIndex < preloadDepth);
      }

      return result;
    });

    // Save full ranked post IDs to Redis list cache if it was newly retrieved/ranked (page = 1 or isRefresh = true)
    if (userId && isCacheable && (isRefresh || start === 1) && finalRankedVideos.length > 0) {
      const rankedPostIds = finalRankedVideos.map(v => v._id.toString());
      setImmediate(() => redisFeed.setCachedFeed(userId, rankedPostIds, cacheKey));
    }

    // Calculate prefetch metadata to help frontend implement smooth buffering
    const hasMore = true; // Always true for seamless infinity scroll
    const nextStart = start + 1;
    const totalAvailable = finalFeed.length;

    // ── Tier 4: Persist the served post IDs into Redis seen-tracker & active session served list ──
    // We only track organic, non-ad posts in the served page.
    if (userId) {
      const servedIds = paginatedData
        .filter(item => item._id && !item.isAd && item.feedType !== "profile_recommendation_list" && item.feedType !== "shorts_shelf")
        .map(item => item._id.toString());
      // Fire-and-forget: do not delay the response
      setImmediate(() => {
        redisFeed.addSeenPosts(userId, servedIds);
        feedSession.addServedSessionIds(userId, servedIds);
      });
    }

    return res.status(200).json({
      status: true,
      message: "Retrieve the videos uploaded by users.",
      serverTimestamp: Date.now(),
      data: optimizedData,
      config: {
        preloadDepth: global.settingJSON.preloadDepth || 3,
        autoPlayEnabled: global.settingJSON.autoPlayEnabled !== false,
        viewTrackingThreshold: global.settingJSON.viewTrackingThreshold || 2, // seconds
        adsEnabled: global.settingJSON.adsEnabled !== false,
        internalAdsEnabled: global.settingJSON.internalAdsEnabled !== false,
      },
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

    if (!videoId) {
      return res.status(200).json({ status: false, message: "Missing required videoId." });
    }

    // 1. Find the video to get context for interest updates
    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(200).json({ status: false, message: "Video not found." });
    }

    const uploaderId = video.userId;
    const isGuest = !userId || userId.toString().trim() === "" || !mongoose.Types.ObjectId.isValid(userId);

    // Always log/update watch history for any logged-in user (including owner)
    if (!isGuest) {
      const existingHistory = await WatchHistory.findOne({ userId, videoId });
      if (!existingHistory) {
        await new WatchHistory({ userId, videoId, videoUserId: uploaderId }).save();
      } else {
        existingHistory.createdAt = new Date();
        await existingHistory.save();
      }
    }

    // 2. ONLY log and increment if it's NOT the owner watching
    const isOwner = !isGuest && userId.toString() === uploaderId.toString();

    if (!isOwner) {
      // Create detailed view record (for both registered and guest users)
      const viewer = !isGuest ? await User.findById(userId) : null;
      const newView = new VideoView({
        userId: isGuest ? null : userId,
        uploaderId,
        videoId,
        country: viewer ? viewer.country : (req.body.country || "Unknown"),
        watchSeconds: watchSeconds || 0,
        isCompleted: isCompleted || false,
      });
      await newView.save();

      // --- ADVANCED: DYNAMIC INTEREST UPDATING ---
      if (!isGuest) {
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

      // --- MILESTONE NOTIFICATION (NEW) ---
      // Triggered at: 5, 10, 100, 1000, 5000, 10000, 50000...
      const milestones = [1000000, 500000, 100000, 50000, 10000, 5000, 1000, 100, 10, 5];
      const currentMilestone = milestones.find((m) => video.viewCount === m);

      if (currentMilestone && currentMilestone > (video.lastViewMilestone || 0)) {
        video.lastViewMilestone = currentMilestone;

        const uploader = await User.findById(uploaderId);
        if (uploader && uploader.fcmToken) {
          const { sendNotification } = require("../../util/notificationHelper");
          sendNotification({
            userId: uploader._id,
            title: "Milestone Reached! 🚀",
            body: `Congratulations! Your reel just reached ${formatCount(currentMilestone)} views. Keep sharing to grow your audience!`,
            type: "MILESTONE",
            contentId: video._id.toString(),
            senderId: uploader._id.toString(),
            senderName: "PamTok",
            senderImage: "",
            image: video.videoImage || "",
            fcmToken: uploader.fcmToken,
          });
        }
      }

      await video.save();

      // --- REAL-TIME SYNC ---
      if (global.emitVideoUpdate) {
        global.emitVideoUpdate(video._id, {
          viewCount: video.viewCount,
          formattedViewCount: video.formattedViewCount
        });
      }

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

          // Increment Ad Revenue for the uploader
          const uploader = await User.findById(video.userId);
          if (uploader) {
            const revenuePerView = (global.settingJSON.adCreatorRevenuePer1000Views || 5) / 1000;
            uploader.adRevenue = (uploader.adRevenue || 0) + revenuePerView;
            await uploader.save();
          }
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

    if (!videoId) {
      return res.status(200).json({ status: false, message: "Missing required videoId." });
    }

    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(200).json({ status: false, message: "Video not found." });
    }

    const uploaderId = video.userId;
    const isGuest = !userId || userId.toString().trim() === "" || !mongoose.Types.ObjectId.isValid(userId);

    // Only log if guest or not owner
    const isOwner = !isGuest && userId.toString() === uploaderId.toString();

    if (!isOwner) {
      // Check if reach already logged recently (e.g., within 24 hours) to avoid spam
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      let existingReach = null;
      if (!isGuest) {
        existingReach = await VideoReach.findOne({
          userId,
          videoId,
          createdAt: { $gte: oneDayAgo }
        });
      }

      if (!existingReach) {
        const viewer = !isGuest ? await User.findById(userId) : null;
        await VideoReach.create({
          userId: isGuest ? null : userId,
          videoId,
          uploaderId,
          country: viewer ? viewer.country : (req.body.country || "Unknown")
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
      Notification.deleteMany({ contentId: video._id.toString() }),
      Report.deleteMany({ videoId: video._id }),
      Video.deleteOne({ _id: video._id }),
    ]);
    clearCandidateCache();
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
      // --- LOGIC FOR UNLIKE ---
      await Promise.all([
        LikeHistoryOfPostOrVideo.deleteOne({ _id: alreadylikedVideo._id }),
        Video.findByIdAndUpdate(video._id, { $inc: { likeCount: -1 } })
      ]);

      // --- REAL-TIME SYNC ---
      if (global.emitVideoUpdate) {
        const updatedVideo = await Video.findById(video._id).select("likeCount formattedLikeCount");
        if (updatedVideo) {
          global.emitVideoUpdate(video._id, {
            likeCount: updatedVideo.likeCount,
            formattedLikeCount: updatedVideo.formattedLikeCount || formatCount(updatedVideo.likeCount)
          });
        }
      }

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

      // --- REAL-TIME SYNC ---
      if (global.emitVideoUpdate) {
        const updatedVideo = await Video.findById(video._id).select("likeCount formattedLikeCount");
        if (updatedVideo) {
          global.emitVideoUpdate(video._id, {
            likeCount: updatedVideo.likeCount,
            formattedLikeCount: updatedVideo.formattedLikeCount || formatCount(updatedVideo.likeCount)
          });
        }
      }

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

        let contentType = "video";
        let notificationTitle = "New Like! ❤️";
        let notificationType = "LIKE";

        if (video.playlistId) {
          contentType = "video playlist";
          notificationTitle = "Playlist Liked! ❤️";
          notificationType = "POST_LIKE";
        } else if (video.type === "image_carousel") {
          contentType = "post";
          notificationTitle = "Post Liked! ❤️";
          notificationType = "POST_LIKE";
        } else if (video.type === "post" || video.type === "poll" || video.type === "text") {
          contentType = "post";
          notificationTitle = "Post Liked! ❤️";
          notificationType = "POST_LIKE";
        } else if (video.isReel === false) {
          contentType = "video";
          notificationTitle = "Video Liked! ❤️";
          notificationType = "POST_LIKE";
        } else {
          contentType = "reel";
          notificationTitle = "Reel Liked! ❤️";
          notificationType = "LIKE";
        }

        const isPost = notificationType === "POST_LIKE";

        sendNotification({
          userId: videoOwner._id,
          title: notificationTitle,
          body: `${user.name} just liked your ${contentType}.`,
          type: notificationType,
          contentId: video._id.toString(),
          senderId: user._id.toString(),
          senderName: user.name,
          senderImage: user.image || "",
          image: (isPost && video.images && video.images.length > 0) ? video.images[0] : (video.videoImage || ""),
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

    // --- REAL-TIME SYNC ---
    if (global.emitVideoUpdate) {
      global.emitVideoUpdate(videoId, {
        shareCount: updatedVideo.shareCount,
        formattedShareCount: updatedVideo.formattedShareCount || formatCount(updatedVideo.shareCount)
      });
    }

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

    if (req.query.userId && video.userId && video.userId.toString() !== req.query.userId.toString()) {
      return res.status(200).json({ status: false, message: "You are not authorized to delete this post." });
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

    const videoComments = await PostOrVideoComment.find({ videoId: video._id }, "_id");
    const commentIds = videoComments.map((c) => c._id);

    await Promise.all([
      LikeHistoryOfPostOrVideo.deleteMany({ videoId: video._id }),
      PostOrVideoComment.deleteMany({ videoId: video._id }),
      LikeHistoryOfpostOrvideoComment.deleteMany({ commentId: { $in: commentIds } }),
      WatchHistory.deleteMany({ videoId: video._id }),
      HashTagUsageHistory.deleteMany({ videoId: video._id }),
      Report.deleteMany({ videoId: video._id }),
      Notification.deleteMany({ contentId: video._id.toString() }),
      Video.deleteOne({ _id: video._id }),
    ]);
    clearCandidateCache();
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
      Video.countDocuments({ songId: songId, showInFeed: { $ne: false }, isProcessing: { $ne: true } }),
      Video.aggregate([
        { $match: { songId: songId, showInFeed: { $ne: false }, isProcessing: { $ne: true } } },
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
            videoUrl720p: 1,
            videoUrlMedium: 1,
            videoUrlLow: 1,
            images: 1,
            type: 1,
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
            audioName: { $ifNull: ["$song.songTitle", "Music"] },
            audioArtist: { $ifNull: ["$song.singerName", "Unknown Artist"] },
            hashTag: "$hashTag.hashTag",
            userId: "$user._id",
            name: "$user.name",
            userName: "$user.userName",
            userImage: "$user.image",
            userIsFake: "$user.isFake",
            feedType: { $ifNull: ["$type", "video"] },
            isReel: { $ifNull: ["$isReel", { $cond: { if: { $eq: ["$playlistId", null] }, then: true, else: false } }] },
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
          as: "uploader"
        }
      },
      { $unwind: "$uploader" },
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
        $lookup: {
          from: "users",
          localField: "video.challengerId",
          foreignField: "_id",
          as: "challengerUser"
        }
      },
      { $unwind: { path: "$challengerUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "battlevotes",
          let: { videoId: "$video._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$videoId", "$$videoId"] },
                    { $eq: ["$userId", userId] }
                  ]
                }
              }
            }
          ],
          as: "userVote"
        }
      },
      { $unwind: { path: "$userVote", preserveNullAndEmptyArrays: true } },
      // --- SOUND REUSE LOOKUP (NEW) ---
      {
        $lookup: {
          from: "videos",
          localField: "video.originalVideoId",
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
      // ✅ Like/comment/view lookups for interaction metadata
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          let: { videoId: "$video._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$videoId", "$$videoId"] },
                    { $eq: ["$userId", userId] }
                  ]
                }
              }
            }
          ],
          as: "userLike"
        }
      },
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          localField: "video._id",
          foreignField: "videoId",
          as: "allLikes"
        }
      },
      {
        $lookup: {
          from: "postorvideocomments",
          localField: "video._id",
          foreignField: "videoId",
          as: "allComments"
        }
      },
      // --------------------------------
      {
        $project: {
          _id: "$video._id",
          caption: "$video.caption",
          videoImage: "$video.videoImage",
          images: "$video.images",
          type: "$video.type",
          poll: "$video.poll",
          videoUrl: "$video.videoUrl",
          videoUrl720p: "$video.videoUrl720p",
          videoUrlMedium: "$video.videoUrlMedium",
          videoUrlLow: "$video.videoUrlLow",
          createdAt: "$video.createdAt",
          userId: "$video.userId",
          // ✅ Interaction counts
          isLike: { $cond: { if: { $gt: [{ $size: "$userLike" }, 0] }, then: true, else: false } },
          likeCount: { $size: "$allLikes" },
          commentCount: { $size: "$allComments" },
          viewCount: { $ifNull: ["$video.viewCount", 0] },
          savedAt: "$createdAt",
          name: "$uploader.name",
          userName: "$uploader.userName",
          userImage: "$uploader.image",
          isVerified: "$uploader.isVerified",

          // --- STANDARDIZED AUDIO METADATA (NEW) ---
          isOriginalSound: "$video.isOriginalSound",
          originalVideoId: "$video.originalVideoId",
          audioName: {
            $cond: {
              if: { $ne: ["$video.songId", null] },
              then: { $ifNull: ["$song.songTitle", "Music"] },
              else: {
                $concat: [
                  "Original Sound - @",
                  {
                    $cond: {
                      if: { $ne: ["$video.originalVideoId", null] },
                      then: { $ifNull: ["$originalCreator.userName", "Unknown"] },
                      else: { $ifNull: ["$uploader.userName", "Creator"] }
                    }
                  }
                ]
              }
            }
          },
          audioArtist: {
            $cond: {
              if: { $ne: ["$video.songId", null] },
              then: { $ifNull: ["$song.singerName", "Unknown Artist"] },
              else: {
                $cond: {
                  if: { $ne: ["$video.originalVideoId", null] },
                  then: { $ifNull: ["$originalCreator.userName", { $ifNull: ["$originalCreator.name", "Unknown"] }] },
                  else: { $ifNull: ["$uploader.userName", { $ifNull: ["$uploader.name", "Creator"] }] }
                }
              }
            }
          },
          originalVideoUrl: "$originalVideo.videoUrl",
          songLink: "$song.songLink",

          songTitle: {
            $cond: {
              if: { $ne: ["$video.songId", null] },
              then: "$song.songTitle",
              else: {
                $concat: [
                  "Original Sound - @",
                  {
                    $cond: {
                      if: { $ne: ["$video.originalVideoId", null] },
                      then: { $ifNull: ["$originalCreator.userName", "Unknown"] },
                      else: { $ifNull: ["$uploader.userName", "Creator"] }
                    }
                  }
                ]
              }
            }
          },
          singerName: {
            $cond: {
              if: { $ne: ["$video.songId", null] },
              then: "$song.singerName",
              else: {
                $cond: {
                  if: { $ne: ["$video.originalVideoId", null] },
                  then: { $ifNull: ["$originalCreator.userName", "Unknown"] },
                  else: { $ifNull: ["$uploader.userName", "Creator"] }
                }
              }
            }
          },
          songImage: { $ifNull: ["$song.songImage", "$uploader.image"] },

          // Reel Battle Metadata
          isReelBattle: { $literal: false },
          battleType: { $ifNull: ["$video.battleType", ""] },
          battleStatus: { $ifNull: ["$video.battleStatus", ""] },
          battleEndTime: { $ifNull: ["$video.battleEndTime", null] },
          battleDurationHours: { $ifNull: ["$video.battleDurationHours", 24] },
          wagerCoins: { $ifNull: ["$video.wagerCoins", 0] },

          challengerId: { $ifNull: ["$video.challengerId", null] },
          challengerVideoUrl: { $ifNull: ["$video.challengerVideoUrl", ""] },
          challengerVideoUrlMedium: { $ifNull: ["$video.challengerVideoUrlMedium", ""] },
          challengerVideoUrlLow: { $ifNull: ["$video.challengerVideoUrlLow", ""] },
          challengerVideoImage: { $ifNull: ["$video.challengerVideoImage", ""] },
          challengerCaption: { $ifNull: ["$video.challengerCaption", ""] },

          creatorVotes: { $ifNull: ["$video.creatorVotes", 0] },
          challengerVotes: { $ifNull: ["$video.challengerVotes", 0] },

          isVoted: { $cond: { if: "$userVote", then: true, else: false } },
          votedFor: { $ifNull: ["$userVote.votedFor", ""] },

          challengerName: { $ifNull: ["$challengerUser.name", ""] },
          challengerUserName: { $ifNull: ["$challengerUser.userName", ""] },
          challengerUserImage: { $ifNull: ["$challengerUser.image", ""] },
          challengerIsVerified: { $ifNull: ["$challengerUser.isVerified", false] },

          remainingSeconds: {
            $cond: {
              if: { $and: ["$video.isReelBattle", "$video.battleEndTime"] },
              then: {
                $max: [0, { $floor: { $divide: [{ $subtract: ["$video.battleEndTime", new Date()] }, 1000] } }]
              },
              else: 0
            }
          },

          shareLink: {
            $cond: {
              if: { $ne: ["$video.playlistId", null] },
              then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/l/", { $toString: "$video.playlistId" }] },
              else: {
                $cond: {
                  if: {
                    $and: [
                      { $in: ["$video.type", ["post", "poll", "text", "image_carousel"]] },
                      { $or: [{ $eq: ["$video.videoUrl", null] }, { $eq: ["$video.videoUrl", ""] }] }
                    ]
                  },
                  then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/p/", { $toString: "$video._id" }] },
                  else: {
                    $cond: {
                      if: { $eq: [{ $ifNull: ["$video.isReel", true] }, false] },
                      then: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/v/", { $toString: "$video._id" }] },
                      else: { $concat: [(global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com", "/reel/", { $toString: "$video._id" }] }
                    }
                  }
                }
              }
            }
          },
          // ✅ Include playlistId so the client can correctly route reels vs playlist videos
          playlistId: { $ifNull: ["$video.playlistId", null] },
          isReel: { $ifNull: ["$video.isReel", { $cond: { if: { $eq: ["$video.playlistId", null] }, then: true, else: false } }] },
        }
      }
    ]);

    const sanitizedSavedVideos = savedVideos.map(v => ({
      ...v,
      poll: sanitizePoll(v.poll, userId)
    }));

    return res.status(200).json({
      status: true,
      message: "Success",
      totalSaved,
      data: sanitizedSavedVideos
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// --- MAINTENANCE: FIX OLD REELS ---
// Run this once to update all legacy videos that don't have the isReel flag
exports.fixOldReels = async (req, res) => {
  try {
    const result = await Video.updateMany(
      { isReel: { $exists: false } },
      [
        {
          $set: {
            isReel: {
              $cond: {
                if: { $eq: ["$playlistId", null] },
                then: true,
                else: false
              }
            }
          }
        }
      ]
    );

    return res.status(200).json({
      status: true,
      message: "Maintenance: Old reels updated successfully.",
      data: result
    });
  } catch (error) {
    console.error("Maintenance Error:", error);
    return res.status(500).json({ status: false, message: error.message });
  }
};

// Get HLS Decryption Key
exports.getVideoKey = async (req, res) => {
  try {
    const { videoId } = req.params;
    const isChallenger = req.query.isChallenger === "true";

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      return res.status(400).send("Invalid video ID");
    }

    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(404).send("Video not found");
    }

    let keyHex = isChallenger ? video.challengerHlsEncryptionKey : video.hlsEncryptionKey;
    if (!keyHex) {
      // Robust fallback check
      keyHex = video.hlsEncryptionKey || video.challengerHlsEncryptionKey;
    }

    if (!keyHex) {
      return res.status(404).send("Decryption key not found for this video");
    }

    const binaryKey = Buffer.from(keyHex, "hex");

    res.set({
      "Content-Type": "application/octet-stream",
      "Content-Length": binaryKey.length,
      "Cache-Control": "public, max-age=31536000",
      // NOTE: Do NOT set Access-Control-Allow-Origin here.
      // Nginx already injects it via the dynamic $cors_origin variable.
      // Setting it here too causes the browser-rejected "multiple values" CORS error.
    });

    return res.status(200).send(binaryKey);
  } catch (error) {
    console.error("[Get HLS Key Error]:", error);
    return res.status(500).send("Internal Server Error");
  }
};

// Vote on Post Poll
exports.votePoll = async (req, res, next) => {
  try {
    const { videoId, optionId, userId } = req.query;

    if (!videoId || !optionId || !userId) {
      return res.status(200).json({ status: false, message: "videoId, optionId, and userId are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(videoId) || !mongoose.Types.ObjectId.isValid(optionId) || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(200).json({ status: false, message: "Invalid videoId, optionId, or userId." });
    }

    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(200).json({ status: false, message: "Post not found." });
    }

    if (!video.poll || !video.poll.options || video.poll.options.length === 0) {
      return res.status(200).json({ status: false, message: "This post does not have a poll." });
    }

    const userObjId = new mongoose.Types.ObjectId(userId);

    // 1. Remove user from all other options in this poll
    let userVotedOptionBefore = null;
    video.poll.options.forEach(opt => {
      const voteIndex = opt.votes.indexOf(userObjId);
      if (voteIndex !== -1) {
        userVotedOptionBefore = opt._id.toString();
        opt.votes.splice(voteIndex, 1);
      }
    });

    // 2. Add user to selected option if they didn't just unvote the same option
    const option = video.poll.options.id(optionId);
    if (!option) {
      return res.status(200).json({ status: false, message: "Poll option not found." });
    }

    if (userVotedOptionBefore !== optionId.toString()) {
      option.votes.push(userObjId);
    }

    await video.save();

    // 3. Format and sanitize poll for response
    const totalVotes = video.poll.options.reduce((acc, opt) => acc + opt.votes.length, 0);
    const sanitizedOptions = video.poll.options.map(opt => ({
      _id: opt._id,
      optionText: opt.optionText,
      voteCount: opt.votes.length,
      userVoted: opt.votes.some(id => id.toString() === userId.toString())
    }));

    return res.status(200).json({
      status: true,
      message: "Vote cast successfully.",
      poll: {
        question: video.poll.question,
        totalVotes,
        options: sanitizedOptions
      }
    });

  } catch (error) {
    console.error("[Vote Poll Error]:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getDetails = async (req, res) => {
  try {
    const { videoId, userId } = req.query;

    if (!videoId) {
      return res.status(200).json({ status: false, message: "videoId is required." });
    }

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
      return res.status(200).json({ status: false, message: "Invalid videoId." });
    }

    const video = await Video.findById(videoId).populate("userId").populate("songId");
    if (!video) {
      return res.status(200).json({ status: false, message: "Post or Video not found." });
    }

    const [realLikes, realComments] = await Promise.all([
      LikeHistoryOfPostOrVideo.countDocuments({ videoId }),
      PostOrVideoComment.countDocuments({ videoId })
    ]);

    let isLike = false;
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      const likeRecord = await LikeHistoryOfPostOrVideo.findOne({ userId, videoId });
      if (likeRecord) isLike = true;
    }

    const videoObj = video.toObject();
    videoObj.isLike = isLike;
    videoObj.totalLikes = realLikes;
    videoObj.totalComments = realComments;
    videoObj.likeCount = realLikes;
    videoObj.commentCount = realComments;

    if (video.postType === "post" || video.images?.length > 0 || video.poll) {
      videoObj.feedType = "post";
    }

    if (video.poll) {
      videoObj.poll = sanitizePoll(video.poll, userId);
    }

    return res.status(200).json({
      status: true,
      message: "Post details fetched successfully.",
      data: videoObj
    });
  } catch (error) {
    console.error("[Get Details Error]:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

