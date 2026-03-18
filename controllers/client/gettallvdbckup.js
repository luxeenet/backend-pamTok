exports.getAllVideos = async (req, res, next) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;
    let now = dayjs();

    if (!settingJSON) {
      return res.status(200).json({ status: false, message: "Settings not found." });
    }

    // 1. Get User Data & Following list for Personalization
    const currentUser = await User.findById(userId).lean();
    if (!currentUser || currentUser.isBlock) {
      return res.status(200).json({ status: false, message: currentUser?.isBlock ? "You are blocked by admin." : "User not found." });
    }

    const followingList = await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId");
    const followingStrings = followingList.map(id => id.toString());

    // 2. Define The Pipeline
    const pipelineData = [
      { $match: { isBanned: false } },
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
          caption: 1, videoImage: 1, videoUrl: 1, shareCount: 1, viewCount: 1, isFake: 1, 
          songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
          userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
          songTitle: "$song.songTitle", songImage: "$song.songImage", songLink: "$song.songLink", singerName: "$song.singerName",
          hashTag: "$hashTag.hashTag",
          totalLikes: { $size: "$totalLikes" },
          totalComments: { $size: "$totalComments" },
          isLike: { $gt: [{ $size: "$likeHistory" }, 0] },
          time: {
            $let: {
              vars: { timeDiff: { $subtract: [now.toDate(), "$createdAt"] } },
              in: {
                $switch: {
                  branches: [
                    { case: { $gte: ["$$timeDiff", 31536000000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 31536000000] } } }, " years ago"] } },
                    { case: { $gte: ["$$timeDiff", 2592000000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 2592000000] } } }, " months ago"] } },
                    { case: { $gte: ["$$timeDiff", 604800000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 604800000] } } }, " weeks ago"] } },
                    { case: { $gte: ["$$timeDiff", 86400000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 86400000] } } }, " days ago"] } },
                    { case: { $gte: ["$$timeDiff", 3600000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 3600000] } } }, " hours ago"] } },
                    { case: { $gte: ["$$timeDiff", 60000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 60000] } } }, " minutes ago"] } },
                    { case: { $gte: ["$$timeDiff", 1000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 1000] } } }, " seconds ago"] } }
                  ],
                  default: "Just now"
                }
              }
            }
          }
        }
      }
    ];

    // 3. Conditional Match for Fake Data
    let matchCondition = { isBanned: false };
    if (!settingJSON.isFakeData) {
      matchCondition.isFake = false; 
    }

    let allVideos = await Video.aggregate([{ $match: matchCondition }, ...pipelineData]);

    // 4. Scoring Algorithm
    const userInterestMap = new Map(currentUser.interests.map(i => [i.hashTagId.toString(), i.score]));

allVideos = allVideos.map(video => {
  // a. Engagement Score
  const engagementScore = (video.totalLikes || 0) * 10 + (video.totalComments || 0) * 8 + (video.shareCount || 0) * 15 + (video.viewCount || 0) * 1;

  // b. Freshness Score (Exponential Decay)
  const hoursOld = now.diff(dayjs(video.createdAt), 'hour');
  const freshnessScore = Math.exp(-0.05 * hoursOld) * 500; // Boosts videos newer than ~2 days

  // c. Interest Score
  let interestScore = 0;
  if (video.hashTagId && Array.isArray(video.hashTagId)) {
    for (const tagId of video.hashTagId) {
      if (userInterestMap.has(tagId.toString())) {
        interestScore += userInterestMap.get(tagId.toString()) * 5; // Weighted by interest level
      }
    }
  }

  // d. Following Bonus
  const followingBonus = followingStrings.includes(video.userId.toString()) ? 1000 : 0;

  // e. Randomization
  const randomFactor = Math.random() * 50;

  // Final Weight
  const totalWeight = engagementScore + freshnessScore + interestScore + followingBonus + randomFactor;

  return { ...video, weight: totalWeight };
});

allVideos.sort((a, b) => b.weight - a.weight);

    // 5. Priority Video ID & Pagination
    if (req.query.videoId) {
      const videoIndex = allVideos.findIndex(v => v._id.toString() === req.query.videoId);
      if (videoIndex !== -1) {
        const [target] = allVideos.splice(videoIndex, 1);
        allVideos.unshift(target);
      }
    }

    const data = allVideos.slice((start - 1) * limit, start * limit);

    return res.status(200).json({ status: true, message: "Retrieve the videos uploaded by users.", data });

  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};




exports.getAllVideos = async (req, res, next) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }
    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;
    let now = dayjs();
    if (!settingJSON) {
      return res.status(200).json({ status: false, message: "Settings not found." });
    }
    // 1. Get User Data & Following list for Personalization
    const currentUser = await User.findById(userId).lean();
    if (!currentUser || currentUser.isBlock) {
      return res.status(200).json({ status: false, message: currentUser?.isBlock ? "You are blocked by admin." : "User not found." });
    }
    const followingList = await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId");
    const followingStrings = followingList.map(id => id.toString());
    // Get watched video IDs
    const watchedVideoIds = await WatchHistory.find({ userId: userId }).distinct("videoId");
    // 2. Define The Pipeline
    const pipelineData = [
      { $match: { isBanned: false } },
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
          pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$videoId", "$videoId"] }, { $eq: ["$userId", "$userId"] }] } } }],
          as: "likeHistory",
        },
      },

      {
        $project: {
          caption: 1, videoImage: 1, videoUrl: 1, videoUrlMedium: 1, videoUrlLow: 1, shareCount: 1, viewCount: 1, isFake: 1, 
          songId: 1, hashTagId: 1, createdAt: 1, userId: "$user._id", name: "$user.name",
          userName: "$user.userName", userImage: "$user.image", isVerified: "$user.isVerified",
          songTitle: "$song.songTitle", songImage: "$song.songImage", songLink: "$song.songLink", singerName: "$song.singerName",
          hashTag: "$hashTag.hashTag",
          totalLikes: { $size: "$totalLikes" },
          totalComments: { $size: "$totalComments" },
          isLike: { $gt: [{ $size: "$likeHistory" }, 0] },
          time: {
            $let: {
              vars: { timeDiff: { $subtract: [now.toDate(), "$createdAt"] } },
              in: {
                $switch: {
                  branches: [
                    { case: { $gte: ["$timeDiff", 31536000000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$timeDiff", 31536000000] } } }, " years ago"] } },
                    { case: { $gte: ["$timeDiff", 2592000000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$timeDiff", 2592000000] } } }, " months ago"] } },
                    { case: { $gte: ["$timeDiff", 604800000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$timeDiff", 604800000] } } }, " weeks ago"] } },
                    { case: { $gte: ["$timeDiff", 86400000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$timeDiff", 86400000] } } }, " days ago"] } },
                    { case: { $gte: ["$timeDiff", 3600000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$timeDiff", 3600000] } } }, " hours ago"] } },
                    { case: { $gte: ["$timeDiff", 60000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$timeDiff", 60000] } } }, " minutes ago"] } },
                    { case: { $gte: ["$timeDiff", 1000] }, then: { $concat: [{ $toString: { $floor: { $divide: ["$timeDiff", 1000] } } }, " seconds ago"] } }
                  ],
                  default: "Just now"
                }
              }
            }
          }
        }
      }
    ];
    // 3. Conditional Match for Fake Data and Watched Videos
    let matchCondition = { isBanned: false, _id: { $nin: watchedVideoIds }, userId: { $ne: userId } };
    if (!settingJSON.isFakeData) {
      matcCondition.isFake = false; 
    }
    let allVideos = await Video.aggregate([{ $match: matchCondition }, ...pipelineData]);
    if (allVideos.length === 0) {
      delete matchCondition._id;
      allVideos = await Video.aggregate([{ $match: matchCondition }, ...pipelineData]);
    }
    // 4. Scoring Algorithm
    const userInterestMap = new Map()
    if (currentUser.interests) {
      currentUser.interests.forEach(interest => {
        userInterestMap.set(interest.hashTagId.toString(), interest.score);
      });
    }
    allVideos = allVideos.map(video => {
      // a. Engagement Score
      const engagementScore = (video.totalLikes || 0) * 10 + (video.totalComments || 0) * 8 + (video.shareCount || 0) * 15 + (video.viewCount || 0) * 1;
      // b. Freshness Score (Exponential Decay)
      const hoursOld = now.diff(dayjs(video.createdAt), 'hour');
      const freshnessScore = Math.exp(-0.05 * hoursOld) * 500; // Boosts videos newer than ~2 days
      // c. Interest Score
      let interestScore = 0;
      if (video.hashTagId && Array.isArray(video.hashTagId)) {
        for (const tagId of video.hashTagId) {
          if (userInterestMap.has(tagId.toString())) {
            interestScore += userInterestMap.get(tagId.toString()) * 5; // Weighted by interest level
          }
        }
      }
      // d. Following Bonus
      const followingBonus = followingStrings.includes(video.userId.toString()) ? 1000 : 0;
      // e. Randomization
      const randomFactor = Math.random() * 50;
      // Final Weight
      const totalWeight = engagementScore + freshnessScore + interestScore + followingBonus + randomFactor;
      return { ...video, weight: totalWeight };
    });
    allVideos.sort((a, b) => b.weight - a.weight);
    // 5. Priority Video ID & Pagination
    if (req.query.videoId) {
      const videoIndex = allVideos.findIndex(v => v._id.toString() === req.query.videoId);
      if (videoIndex !== -1) {
        const [target] = allVideos.splice(videoIndex, 1);
        allVideos.unshift(target);
      }
    }
    constdata = allVideos.slice((start - 1) * limit, start * limit);
    return res.status(200).json({ status: true, message: "Retrieve the videos uploaded by users.", data });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};



