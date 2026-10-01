const Post = require("../../models/post.model");
const fs = require("fs");
const mongoose = require("mongoose");
const User = require("../../models/user.model");
const HashTag = require("../../models/hashTag.model");
const PostView = require("../../models/postView.model");
const FollowerFollowing = require("../../models/followerFollowing.model");
const AIClassificationService = require("../../services/aiClassification.service");
const HashTagUsageHistory = require("../../models/hashTagUsageHistory.model");
const Report = require("../../models/report.model");
const PostOrVideoComment = require("../../models/postOrvideoComment.model");
const LikeHistoryOfpostOrvideoComment = require("../../models/likeHistoryOfpostOrvideoComment.model");
const Notification = require("../../models/notification.model");
const AdCampaign = require("../../models/adCampaign.model");
const { injectAds } = require("../../util/adInjection");
const LikeHistoryOfPostOrVideo = require("../../models/likeHistoryOfpostOrvideo.model");
const SleepCreator = require("../../models/sleepCreator.model");
const { deleteFiles } = require("../../util/deletefile");
const { generateUniqueVideoOrPostId } = require("../../util/generateUniqueVideoOrPostId");
const dayjs = require("dayjs");
const admin = require("../../util/privateKey");
const ModerationService = require("../../services/moderation.service");
const { rejectContent } = require("../../util/rejectionHelper");

// Storage Service
const storageService = require("../../services/storage/StorageService");
const { clearCandidateCache } = require("./video.controller");
const { optimizeImage } = require("../../util/imageOptimizer");

//upload post by particular user
exports.uploadPost = async (req, res, next) => {
  try {
    if (!req.query.userId) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "userId must be requried." });
    }

    if (!req.files) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const [uniquePostId, user] = await Promise.all([generateUniqueVideoOrPostId(), User.findOne({ _id: req.query.userId, isFake: false })]);

    if (!user) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    const post = new Post();

    post.userId = user._id;
    post.caption = req?.body?.caption ? req.body.caption : "";

    if (req?.body?.hashTagId) {
      const multipleHashTag = req?.body?.hashTagId.toString().split(",");
      post.hashTagId = multipleHashTag;

      //create history for each hashtag used
      await multipleHashTag.map(async (hashTagId) => {
        const hashTag = await HashTag.findById(hashTagId);
        if (hashTag) {
          const hashTagUsageHistory = new HashTagUsageHistory({
            userId: user._id,
            hashTagId: hashTagId,
            postId: post._id,
          });
          await hashTagUsageHistory.save();
        }
      });
    }

    // Images will be handled in background to speed up response and allow moderation
    post.uniquePostId = uniquePostId;
    post.mainPostImage = "storage/male.png"; // Placeholder
    await post.save();

    // --- BACKGROUND PROCESSING (Moderation, Upload & AI) ---
    setImmediate(async () => {
      try {
        console.log(`\x1b[36m[Background]\x1b[0m Processing post: ${post._id}`);

        // 1. Moderation Layer 1: Sensitive Text (Violence, Drugs, Weapons, etc)
        console.log(`\x1b[36m[Moderation]\x1b[0m Running Text check for post: ${post._id}`);
        const hashtagText = post.hashTagId ? post.hashTagId.map(t => typeof t === 'object' ? t.hashTag : t).join(" ") : "";
        const textToModerate = `${post.caption} ${hashtagText}`;
        const textMatches = ModerationService.moderateText(textToModerate);

        if (textMatches) {
          console.log(`\x1b[31m[Moderation]\x1b[0m Post ${post._id} rejected due to sensitive text: ${textMatches.map(m => m.category).join(", ")}`);
          await rejectContent(post._id, post.userId, "post");
          if (req.files) deleteFiles(req.files);
          return;
        }

        // 2. Moderation Layer 2: Visual (NSFWJS) - BEFORE R2 Upload
        let isNSFW = false;
        if (req?.files?.postImage) {
          for (const file of req.files.postImage) {
            console.log(`\x1b[36m[Moderation]\x1b[0m Checking post image: ${file.path}`);
            const result = await ModerationService.moderateImage(file.path);
            if (result) {
              isNSFW = true;
              break;
            }
          }
        }

        if (isNSFW) {
          console.log(`\x1b[31m[Moderation]\x1b[0m Post ${post._id} rejected due to NSFW content.`);
          await rejectContent(post._id, post.userId, "post");
          if (req.files) deleteFiles(req.files);
          return;
        }

        // 2. Upload images to StorageService
        if (req?.files?.postImage) {
          const uploadResults = await Promise.all(
            req.files.postImage.map(async (file) => {
              try {
                await optimizeImage(file.path);
              } catch (optimizeErr) {
                console.warn("[Background Image Optimization Error]:", optimizeErr.message);
              }
              return await storageService.uploadFile(file, "posts");
            })
          );
          const postImageData = uploadResults.map((result) => result.url);

          post.mainPostImage = postImageData[0];
          post.postImage = postImageData;
          await post.save();
          console.log(`\x1b[32m[Background]\x1b[0m Post images uploaded: ${post._id}`);
        }

        // 3. AI Classification
        AIClassificationService.classifyContent(post._id, "post");
        clearCandidateCache();

        // 4. Cleanup local files
        if (req.files) deleteFiles(req.files);

      } catch (err) {
        console.error(`\x1b[31m[Background Error]\x1b[0m`, err);
        if (req.files) deleteFiles(req.files);
      }
    });

    // Helper function to match uploaded URL to original file (pseudo)
    function resultUrlMatches(file, url) {
      return url.includes(file.filename);
    }

    return res.status(200).json({
      status: true,
      message: "Post has been uploaded by the user.",
      post: {
        ...post._doc,
        shareLink: ((global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com") + "/p/" + post._id
      },
    });
  } catch (error) {
    console.log(error);
    // Files are deleted in background if successful, but if it fails before that:
    if (req.files) deleteFiles(req.files);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Sever Error",
    });
  }
};

//update post by particular user
exports.updatePostByUser = async (req, res, next) => {
  try {
    if (!req.query.userId || !req.query.postId) {
      return res.status(200).json({ status: false, message: "userId and postId must be requried." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const postId = new mongoose.Types.ObjectId(req.query.postId);

    const [user, postOfUser] = await Promise.all([User.findOne({ _id: userId }), Post.findOne({ _id: postId, userId: userId })]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!postOfUser) {
      return res.status(200).json({ status: false, message: "post does not found for this user." });
    }

    if (req?.body?.hashTagId) {
      const existingHistory = await HashTagUsageHistory.find({ userId: user._id, postId: postOfUser._id });

      if (existingHistory.length > 0) {
        console.log("Check if a history record already exists for the user and post");

        await HashTagUsageHistory.deleteMany({ userId: user._id, postId: postOfUser._id });
      }

      const multipleHashTag = req?.body?.hashTagId.toString().split(",");
      postOfUser.hashTagId = multipleHashTag.length > 0 ? multipleHashTag : [];

      await Promise.all(
        multipleHashTag.map(async (hashTagId) => {
          const hashTag = await HashTag.findById(hashTagId);

          if (hashTag) {
            console.log("Create a new history record if it doesn't exist");

            const hashTagUsageHistory = new HashTagUsageHistory({
              userId: user._id,
              postId: postOfUser._id,
              hashTagId: hashTagId,
            });
            await hashTagUsageHistory.save();
          }
        })
      );
    }

    postOfUser.location = req.body.location ? req.body.location : postOfUser.location;
    postOfUser.locationCoordinates.latitude = req.body.latitude ? req.body.latitude : postOfUser.latitude;
    postOfUser.locationCoordinates.longitude = req.body.longitude ? req.body.longitude : postOfUser.longitude;
    postOfUser.caption = req.body.caption ? req.body.caption : postOfUser.caption;
    await postOfUser.save();
    clearCandidateCache();

    return res.status(200).json({ status: true, message: "Post has been updated.", data: postOfUser });
  } catch (error) {
    if (req.files) deleteFiles(req.files);
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Sever Error" });
  }
};

//if isFakeData on then real+fake posts otherwise fake posts
exports.getAllPosts = async (req, res, next) => {
  try {
    const userId_raw = req.query.userId;
    const userId = userId_raw && userId_raw.trim() !== "" ? new mongoose.Types.ObjectId(userId_raw) : null;
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;
    let now = dayjs();

    if (!global.settingJSON) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    // 1. Get User Data & Context for Personalization
    const currentUser = userId ? await User.findById(userId).lean() : null;
    if (userId && !currentUser) {
      return res.status(200).json({ status: false, message: "User not found." });
    }
    if (currentUser && currentUser.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by admin." });
    }

    const followingList = userId ? await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId") : [];
    const followingStrings = new Set(followingList.map(id => id.toString()));

    // SAS: Get Mutual Follows (Followers who I also follow)
    const mutualFollowsList = userId && followingList.length > 0 ? await FollowerFollowing.find({ fromUserId: { $in: followingList }, toUserId: userId }).distinct("fromUserId") : [];
    const mutualFollowStrings = new Set(mutualFollowsList.map(id => id.toString()));

    // SAS: Get Interaction Depth (Users I liked/commented on recently)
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

    // Repetition Control: Get PostView records
    const [viewedPosts, sleptCreatorsList] = userId ? await Promise.all([
      PostView.find({ userId }).distinct("postId"),
      SleepCreator.find({ userId }).distinct("creatorId")
    ]) : [[], []];
    const viewedPostIds = new Set(viewedPosts.map(id => id.toString()));
    const sleptCreatorStrings = new Set(sleptCreatorsList.map(id => id.toString()));

    // 2. Multi-Stage Pipeline: STAGE 1 - Candidate Retrieval
    const matchCondition = {};
    if (userId) {
      matchCondition.userId = { $ne: userId };
    }
    if (!global.settingJSON.isFakeData) {
      matchCondition.isFake = false;
    }

    // Basic aggregation to get candidates (limited for performance)
    const candidates = await Post.aggregate([
      { $match: matchCondition },
      { $sample: { size: 1500 } }, // Use sample for better variety in posts
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $lookup: { from: "postorvideocomments", localField: "_id", foreignField: "postId", as: "totalComments" } },
      { $lookup: { from: "hashtags", localField: "hashTagId", foreignField: "_id", as: "hashTag" } },
      { $lookup: { from: "likehistoryofpostorvideos", localField: "_id", foreignField: "postId", as: "totalLikes" } },
      {
        $lookup: {
          from: "likehistoryofpostorvideos",
          let: { postId: "$_id", userId: userId },
          pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$postId", "$$postId"] }, { $eq: ["$userId", "$$userId"] }] } } }],
          as: "likeHistory",
        },
      },
      {
        $project: {
          caption: 1, postImage: 1, shareCount: 1, viewCount: 1, isFake: 1, hashTagId: 1, createdAt: 1,
          userId: "$user._id", name: "$user.name", userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
          userCountry: "$user.country", // Need this for geo-scoring
          hashTag: "$hashTag.hashTag",
          totalLikes: { $size: "$totalLikes" },
          totalComments: { $size: "$totalComments" },
          isLike: { $gt: [{ $size: "$likeHistory" }, 0] },
          playbackConfig: {
            autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] },
            loop: { $literal: false },
            isMuted: { $literal: true },
            preload: { $literal: false }
          }
        },
      },
    ]);

    // 3. STAGE 2 - Intelligent Scoring (SIE 2.0)
    const filteredCandidates = candidates.filter(post => {
      if (userId && sleptCreatorStrings.has(post.userId.toString())) {
        const hash = (post._id.toString() + userId.toString()).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const rand = (hash % 100) / 100;
        if (rand > 0.05) { // 95% reduction in probability
          return false;
        }
      }
      return true;
    });

    let scoredPosts = filteredCandidates.map(post => {
      // a. Engagement Score
      const engagementScore = (post.totalLikes * 20 + post.totalComments * 15 + post.shareCount * 30);

      // b. Freshness (Exponential Decay)
      const hoursOld = now.diff(dayjs(post.createdAt), 'hour');
      const freshnessScore = Math.exp(-0.04 * hoursOld) * 3000;

      // c. Discovery Slot Boost (New Posts)
      let discoveryBoost = 0;
      if (post.viewCount < 500 && hoursOld < 72) {
        discoveryBoost = 500;
      }

      // d. Personalized Interest Alignment
      let interestScore = 0;
      if (post.hashTagId && Array.isArray(post.hashTagId)) {
        post.hashTagId.forEach(tagId => {
          const score = userInterestMap.get(tagId.toString()) || 0;
          interestScore += score * 15;
        });
      }

      // d. Social Context Bonus (SAS 2.0 - Advanced Follower Logic)
      let socialBonus = 0;
      const isFollowing = followingStrings.has(post.userId.toString());
      const isMutual = mutualFollowStrings.has(post.userId.toString());
      const interactionDepth = interactionDepthMap.get(post.userId.toString()) || 0;

      if (isFollowing) socialBonus += 1200; // Base Follow
      if (isMutual) socialBonus += 1800;    // Friendship/Mutual
      socialBonus += interactionDepth * 120; // Interaction Reward
      if (socialBonus > 5000) socialBonus = 5000;

      // e. Geo-Scoring (Local Priority)
      let geoBonus = 0;
      if (currentUser && currentUser.country && post.userCountry && currentUser.country.trim().toLowerCase() === post.userCountry.trim().toLowerCase()) {
        geoBonus = 1200;
      }

      // f. Repetition Suppression (CRITICAL)
      // If viewed, we give a massive negative boost to ensure it drops to the end
      const viewedPenalty = viewedPostIds.has(post._id.toString()) ? -30000 : 0;

      // g. Variety Randomness (ARE - Advanced Randomization Engine)
      const varietyFactor = Math.random() * 150;

      // h. Sleep Creator Penalty
      const sleepPenalty = sleptCreatorStrings.has(post.userId.toString()) ? -900000 : 0;

      const totalScore = engagementScore + freshnessScore + discoveryBoost + interestScore + socialBonus + geoBonus + varietyFactor + viewedPenalty + sleepPenalty;

      return {
        ...post,
        isFollowing: followingStrings.has(post.userId.toString()),
        score: totalScore,
        time: getTimeString(post.createdAt, now),
        shareLink: ((global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com") + "/p/" + post._id
      };
    });

    // 4. STAGE 3 - Ranking & Pagination
    scoredPosts.sort((a, b) => b.score - a.score);

    // ARE: Anti-Cluster Logic (Diversity Injection)
    let finalRankedPosts = [];
    let remainingPosts = [...scoredPosts];
    const totalToRank = Math.min(remainingPosts.length, 800); // Increase ranking depth

    while (remainingPosts.length > 0 && finalRankedPosts.length < totalToRank) {
      let found = false;
      for (let i = 0; i < remainingPosts.length; i++) {
        const post = remainingPosts[i];
        const lastTwoUsers = finalRankedPosts.slice(-2).map(p => p.userId.toString());

        if (!lastTwoUsers.includes(post.userId.toString()) || lastTwoUsers[0] !== lastTwoUsers[1]) {
          finalRankedPosts.push(post);
          remainingPosts.splice(i, 1);
          found = true;
          break;
        }
      }
      if (!found) {
        finalRankedPosts.push(remainingPosts.shift());
      }
    }

    if (remainingPosts.length > 0) finalRankedPosts.push(...remainingPosts);

    let allPosts = finalRankedPosts;

    // Dynamic Post Priority (e.g. from DeepLink)
    if (req.query.postId) {
      const targetIndex = allPosts.findIndex(p => p._id.toString() === req.query.postId);
      if (targetIndex !== -1) {
        const [target] = allPosts.splice(targetIndex, 1);
        allPosts.unshift(target);
      }
    }

    // --- ADSENSE 2.0: Fetch & Inject Ads ---
    const activeAds = await Post.aggregate([
      {
        $match: {
          isAd: true,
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
          }
        }
      },
      { $sample: { size: 5 } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      {
        $project: {
          caption: 1, postImage: 1, shareCount: 1, viewCount: 1,
          userId: "$user._id", name: "$user.name", userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
          isAd: { $literal: true },
          ctaLabel: "$campaign.ctaLabel",
          ctaLink: "$campaign.ctaLink",
          campaignId: "$campaign._id"
        },
      },
    ]);

    const finalFeed = injectAds(allPosts, activeAds, currentUser, "post");

    const startIndex = (start - 1) * limit;

    // INFINITY SCROLL RECYCLING
    let paginatedData = finalFeed.slice(startIndex, startIndex + limit);

    if (paginatedData.length === 0 && finalFeed.length > 0) {
      const recycleIndex = startIndex % finalFeed.length;
      paginatedData = finalFeed.slice(recycleIndex, recycleIndex + limit);
    }

    return res.status(200).json({
      status: true,
      message: "Retrieve the posts uploaded by users.",
      post: paginatedData
    });

  } catch (error) {
    console.error("Error in getAllPosts (SIE 2.0):", error);
    return res.status(500).json({ status: false, message: error.message || "Internal Sever Error" });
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

// Log post view and update interests
exports.logPostView = async (req, res) => {
  try {
    const { userId, postId } = req.body;

    if (!postId) {
      return res.status(200).json({ status: false, message: "Missing required fields." });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(200).json({ status: false, message: "Post not found." });
    }

    const isGuest = !userId || userId.trim() === "";
    const isOwner = !isGuest && userId.toString() === post.userId.toString();

    // Only log if not owner
    if (!isOwner) {
      if (!isGuest) {
        // Upsert view record to avoid duplicates if user scrolls back
        await PostView.findOneAndUpdate(
          { userId, postId },
          { uploaderId: post.userId },
          { upsert: true, new: true }
        );

        // Update user interests (smaller boost for posts than videos)
        const user = await User.findById(userId);
        if (user && post.hashTagId && Array.isArray(post.hashTagId)) {
          post.hashTagId.forEach(tagId => {
            const interestIndex = user.interests.findIndex(i => i.hashTagId.toString() === tagId.toString());
            if (interestIndex > -1) {
              user.interests[interestIndex].score += 0.5; // Half point for a post view
            } else {
              user.interests.push({ hashTagId: tagId, score: 0.5 });
            }
          });
          await user.save();
        }
      }

      // Increment view count on post
      post.viewCount = (post.viewCount || 0) + 1;
      await post.save();

      return res.status(200).json({ status: true, message: "Post view logged." });
    }

    return res.status(200).json({ status: true, message: "Owner view ignored." });
  } catch (error) {
    console.error("Error in logPostView:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

//get particular user's posts
exports.postsOfUser = async (req, res, next) => {
  try {
    const targetId_raw = req.query.toUserId;
    const userId_raw = req.query.userId;
    if (!targetId_raw || targetId_raw.trim() === "") {
      return res.status(200).json({ status: false, message: "toUserId is required." });
    }

    const targetId = new mongoose.Types.ObjectId(targetId_raw);
    const userId = userId_raw && userId_raw.trim() !== "" ? new mongoose.Types.ObjectId(userId_raw) : null;

    const [user, posts, followingList] = await Promise.all([
      User.findOne({ _id: targetId }).lean(),
      Post.find({ userId: targetId }).select("mainPostImage postImage caption userId").lean().sort({ createdAt: -1 }),
      userId ? FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId") : []
    ]);

    const followingStrings = new Set(followingList.map(id => id.toString()));

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    return res.status(200).json({
      status: true,
      message: "Retrive posts of the particular user.",
      data: posts.map(post => {
        const isFollowing = followingStrings.has(post.userId.toString());
        return {
          ...post,
          isFollowing,
          shareLink: ((global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com") + "/p/" + post._id,
          playbackConfig: {
            autoPlay: global.settingJSON.autoPlayEnabled !== false,
            loop: false,
            isMuted: true,
            preload: false
          }
        };
      }),
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

//delete post of the particular user
exports.deletePostOfUser = async (req, res) => {
  try {
    if (!req.query.postId || !req.query.userId) {
      return res.status(200).json({
        status: false,
        message: "postId and userId must be requried.",
      });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const postId = new mongoose.Types.ObjectId(req.query.postId);

    const [user, post] = await Promise.all([User.findOne({ _id: userId, isFake: false }), Post.findOne({ _id: postId, userId: userId, isFake: false })]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!post) {
      return res.status(200).json({ status: false, message: "post does not found for that user." });
    }

    res.status(200).json({ status: true, message: "Post has been deleted by the user." });

    if (post?.mainPostImage) {
      await storageService.deleteFile(post.mainPostImage);
    }

    if (post?.postImage?.length > 0) {
      await Promise.all(
        post.postImage.map(async (imageUrl) => {
          await storageService.deleteFile(imageUrl);
        })
      );
    }

    await Promise.all([
      LikeHistoryOfPostOrVideo.deleteMany({ postId: post._id }),
      PostOrVideoComment.deleteMany({ postId: post._id }),
      LikeHistoryOfpostOrvideoComment.deleteMany({ postId: post._id }),
      HashTagUsageHistory.deleteMany({ postId: post._id }),
      Report.deleteMany({ postId: post._id }),
      Notification.deleteMany({ contentId: post._id.toString() }),
      post.deleteOne(),
    ]);
    clearCandidateCache();
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Sever Error",
    });
  }
};

// //like or dislike of particular post by the particular user
// exports.likeOrDislikeOfPost = async (req, res) => {
//   try {
//     if (!req.query.userId || !req.query.postId) {
//       return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
//     }

//     const userId = new mongoose.Types.ObjectId(req.query.userId);
//     const postId = new mongoose.Types.ObjectId(req.query.postId);

//     const [user, post, alreadylikedPost] = await Promise.all([User.findOne({ _id: userId }), Post.findById(postId), LikeHistoryOfPostOrVideo.findOne({ userId: userId, postId: postId })]);

//     if (!user) {
//       return res.status(200).json({ status: false, message: "user does not found." });
//     }

//     if (user.isBlock) {
//       return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//     }

//     if (!post) {
//       return res.status(200).json({ status: false, message: "post does not found." });
//     }

//     if (alreadylikedPost) {
//       await LikeHistoryOfPostOrVideo.deleteOne({
//         userId: user._id,
//         postId: post._id,
//       });

//       return res.status(200).json({
//         status: true,
//         message: "The post was marked with a dislike by the user.",
//         isLike: false,
//       });
//     } else {
//       console.log("else");

//       const likeHistory = new LikeHistoryOfPostOrVideo();

//       likeHistory.userId = user._id;
//       likeHistory.postId = post._id;
//       likeHistory.uploaderId = post.userId;
//       await likeHistory.save();

//       res.status(200).json({
//         status: true,
//         message: "The post was marked with a like by the user.",
//         isLike: true,
//       });

//       const postUser = await User.findOne({ _id: post?.userId }).lean();

//       //checks if the user has an fcmToken
//       if (postUser && postUser.fcmToken && postUser.fcmToken !== null) {
//         const adminPromise = await admin;

//         const payload = {
//           token: postUser?.fcmToken,
//           notification: {
//             title: "🔔 Post Liked Alert! 🔔",
//             body: "Hey there! A user has just liked your post. Check it out now!",
//           },
//           data: {
//             type: "POSTLIKE",
//           },
//         };

//         adminPromise
//           .messaging()
//           .send(payload)
//           .then(async (response) => {
//             console.log("Successfully sent with response: ", response);

//             const notification = new Notification();
//             notification.userId = userId; //login userId i.e, to whom notification send
//             notification.otherUserId = postUser._id;
//             notification.title = "🔔 Post Liked Alert! 🔔";
//             notification.message = "Hey there! A user has just liked your post. Check it out now!";
//             notification.image = post.mainPostImage;
//             notification.date = new Date().toLocaleString("en-US", {
//               timeZone: "Asia/Kolkata",
//             });
//             await notification.save();
//           })
//           .catch((error) => {
//             console.log("Error sending message: ", error);
//           });
//       }
//     }
//   } catch (error) {
//     console.log(error);
//     return res.status(500).json({
//       status: false,
//       message: error.message || "Internal Server Error",
//     });
//   }
// };

// like or dislike of particular post by the particular user
exports.likeOrDislikeOfPost = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.postId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const postId = new mongoose.Types.ObjectId(req.query.postId);

    const [user, post, alreadylikedPost] = await Promise.all([
      User.findOne({ _id: userId }),
      Post.findById(postId),
      LikeHistoryOfPostOrVideo.findOne({ userId: userId, postId: postId })
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "user does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!post) {
      return res.status(200).json({ status: false, message: "post does not found." });
    }

    if (alreadylikedPost) {
      await LikeHistoryOfPostOrVideo.deleteOne({
        userId: user._id,
        postId: post._id,
      });

      return res.status(200).json({
        status: true,
        message: "The post was marked with a dislike by the user.",
        isLike: false,
      });
    } else {
      console.log("Processing like and notification...");

      const likeHistory = new LikeHistoryOfPostOrVideo();
      likeHistory.userId = user._id;
      likeHistory.postId = post._id;
      likeHistory.uploaderId = post.userId;
      await likeHistory.save();

      const postUser = await User.findOne({ _id: post?.userId }).lean();

      // Check if the post owner exists and has a token
      if (postUser && postUser.fcmToken && postUser.fcmToken !== "" && postUser._id.toString() !== userId.toString()) {
        const { sendNotification } = require("../../util/notificationHelper");
        sendNotification({
          userId: postUser._id,
          title: "🔔 Post Liked Alert! 🔔",
          body: `${user.name} just liked your post.`,
          type: "LIKE",
          contentId: post._id.toString(),
          senderId: user._id.toString(),
          senderName: user.name,
          senderImage: user.image || "",
          fcmToken: postUser.fcmToken,
        });
      }


      // ✅ FIX 2: Send response AFTER the notification logic starts to prevent Header Errors
      return res.status(200).json({
        status: true,
        message: "The post was marked with a like by the user.",
        isLike: true,
      });
    }
  } catch (error) {
    console.log("likeOrDislikeOfPost Error: ", error);

    // ✅ FIX 3: Prevent duplicate headers on server error
    if (!res.headersSent) {
      return res.status(500).json({
        status: false,
        message: error.message || "Internal Server Error",
      });
    }
  }
};

//when user share the post then shareCount of the particular post increased
exports.shareCountOfPost = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.postId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const postId = new mongoose.Types.ObjectId(req.query.postId);

    const [user, post] = await Promise.all([User.findOne({ _id: userId }), Post.findById(postId)]);

    if (!user) {
      return res.status(200).json({ status: false, message: "user does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (!post) {
      return res.status(200).json({ status: false, message: "post does not found." });
    }

    post.shareCount += 1;
    await post.save();

    return res.status(200).json({
      status: true,
      message: "post has been shared by the user then shareCount has been increased.",
      post: post,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//delete post
exports.deleteParticularPost = async (req, res) => {
  try {
    if (!req.query.postId) {
      return res.status(200).json({ status: false, message: "postId must be required." });
    }

    const post = await Post.findById(req.query.postId);
    if (!post) {
      return res.status(200).json({ status: false, message: "No post found with the provided ID." });
    }

    if (req.query.userId && post.userId && post.userId.toString() !== req.query.userId.toString()) {
      return res.status(200).json({ status: false, message: "You are not authorized to delete this post." });
    }

    res.status(200).json({ status: true, message: "Success." });

    if (post?.mainPostImage) {
      const mainPostImage = post?.mainPostImage?.split("storage");
      if (mainPostImage) {
        if (fs.existsSync("storage" + mainPostImage[1])) {
          fs.unlinkSync("storage" + mainPostImage[1]);
        }
      }
    }

    if (post?.postImage?.length > 0) {
      await post?.postImage.map(async (image) => {
        const postImage = image.split("storage");
        if (postImage) {
          if (fs.existsSync("storage" + postImage[1])) {
            fs.unlinkSync("storage" + postImage[1]);
          }
        }
      });
    }

    await Promise.all([
      LikeHistoryOfPostOrVideo.deleteMany({ postId: post._id }),
      PostOrVideoComment.deleteMany({ postId: post._id }),
      LikeHistoryOfpostOrvideoComment.deleteMany({ postId: post._id }),
      HashTagUsageHistory.deleteMany({ postId: post._id }),
      Report.deleteMany({ postId: post._id }),
      Notification.deleteMany({ contentId: post._id.toString() }),
      post.deleteOne(),
    ]);
    clearCandidateCache();
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// log post view
exports.logPostView = async (req, res) => {
  try {
    const { userId, postId } = req.body;

    if (!userId || !postId) {
      return res.status(200).json({ status: false, message: "Missing required fields." });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(200).json({ status: false, message: "Post not found." });
    }

    const uploaderId = post.userId;

    if (userId.toString() !== uploaderId.toString()) {
      // 1. Create view record
      const newView = new PostView({ userId, postId });
      await newView.save();

      // 2. Dynamic Interest Update
      const user = await User.findById(userId);
      if (user && post.hashTagId && Array.isArray(post.hashTagId)) {
        post.hashTagId.forEach((tagId) => {
          const interestIndex = user.interests.findIndex((i) => i.hashTagId.toString() === tagId.toString());
          if (interestIndex > -1) {
            user.interests[interestIndex].score += 1;
          } else {
            user.interests.push({ hashTagId: tagId, score: 1 });
          }
        });
        await user.save();
      }

      // 3. Increment Stats
      const uploader = await User.findById(uploaderId);
      if (uploader) {
        uploader.totalViews += 1;
        uploader.formattedTotalViews = formatCount(uploader.totalViews);
        await uploader.save();
      }

      post.viewCount += 1;
      await post.save();

      // --- ADSENSE 2.0: Increment Ad Delivery ---
      if (post.isAd && post.campaignId) {
        const campaign = await AdCampaign.findById(post.campaignId);
        if (campaign && campaign.status === "active") {
          campaign.deliveredViews += 1;
          if (campaign.deliveredViews >= campaign.totalBudgetViews) {
            campaign.status = "completed";
          }
          await campaign.save();

          // Increment Ad Revenue for the uploader
          const uploader = await User.findById(post.userId);
          if (uploader) {
            const revenuePerView = (global.settingJSON.adCreatorRevenuePer1000Views || 5) / 1000;
            uploader.adRevenue = (uploader.adRevenue || 0) + revenuePerView;
            await uploader.save();
          }
        }

      }

      return res.status(200).json({ status: true, message: "Post view logged." });
    } else {
      return res.status(200).json({ status: true, message: "Owner view ignored." });
    }
  } catch (error) {
    console.error("Error in logPostView:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
