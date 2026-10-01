const LiveUser = require("../../models/liveUser.model");

//import model
const User = require("../../models/user.model");
const LiveHistory = require("../../models/liveHistory.model");
const Livevideo = require("../../models/livevideo.model");
const FollowerFollowing = require("../../models/followerFollowing.model");

//private key
const admin = require("../../util/privateKey");

//momemt
const moment = require("moment");

//mongoose
const mongoose = require("mongoose");

// Agora Helper
const { generateRtcToken } = require("../../util/agoraHelper");
const { RtcRole } = require("agora-access-token");

const liveUserFunction = async (liveUser, data) => {
  liveUser.name = data.name;
  liveUser.userName = data.userName;
  liveUser.isFake = data.isFake;
  liveUser.image = data.image;
  liveUser.userId = data._id;

  await liveUser.save();
  return liveUser;
};

//live the user
// exports.liveUser = async (req, res) => {
//   try {
//     if (!req.query.userId) {
//       return res.status(200).json({ status: false, message: "userId must be requried." });
//     }

//     const userId = new mongoose.Types.ObjectId(req.query.userId);

//     const [existUser, existLiveUser] = await Promise.all([User.findOne({ _id: userId }), LiveUser.findOne({ userId: userId })]);

//     if (!existUser) {
//       return res.status(200).json({ status: false, message: "user does not found." });
//     }

//     if (existUser.isBlock) {
//       return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//     }

//     if (existLiveUser) {
//       console.log("delete existLiveUser");
//       await LiveUser.deleteOne({ userId: existUser._id });
//     }

//     //when user is live then create liveUser's history
//     const liveHistory = new LiveHistory();
//     liveHistory.userId = existUser._id;
//     liveHistory.startTime = moment().format("HH:mm:ss");

//     existUser.isLive = true;
//     existUser.liveHistoryId = liveHistory._id;

//     let liveUserData;
//     const liveUser = new LiveUser();
//     liveUser.liveHistoryId = liveHistory._id;
//     liveUserData = await liveUserFunction(liveUser, existUser);

//     await Promise.all([liveHistory.save(), existUser.save()]);

//     res.status(200).json({
//       status: true,
//       message: "User is live Successfully.",
//       data: liveUser,
//     });

//     //notification related
//     const user = await User.find({
//       isBlock: false,
//       isLive: false,
//       _id: { $ne: existUser._id },
//     }).distinct("fcmToken");

//     if (user.length !== 0) {
//       const adminPromise = await admin;

//       const payload = {
//         tokens: user,
//         notification: {
//           title: `${existUser.name} is live now! 🚀✨`,
//           body: "📺 Tap to join the live stream and catch the action! 👉🎥👀",
//           image: existUser.image,
//         },
//         data: {
//           type: "LIVE",
//         },
//       };
//       adminPromise
//         .messaging()
//         .sendEachForMulticast(payload)
//         .then((response) => {
//           console.log("Successfully sent with response: ", response);

//           if (response.failureCount > 0) {
//             response.responses.forEach((res, index) => {
//               if (!res.success) {
//                 console.error(`Error for token ${user[index]}:`, res.error.message);
//               }
//             });
//           }
//         })
//         .catch((error) => {
//           console.log("Error sending message:      ", error);
//         });
//     }
//   } catch (error) {
//     console.log(error);
//     return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
//   }
// };

// Live the user
exports.liveUser = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);

    // 1. Check user and existing live status
    const [existUser, existLiveUser] = await Promise.all([
      User.findOne({ _id: userId }),
      LiveUser.findOne({ userId: userId })
    ]);

    if (!existUser) {
      return res.status(200).json({ status: false, message: "user does not found." });
    }

    if (existUser.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    let liveHistory;
    let isResuming = false;

    if (existUser.isLive && existUser.liveHistoryId) {
      liveHistory = await LiveHistory.findById(existUser.liveHistoryId);
      if (liveHistory && liveHistory.isSaved) {
        isResuming = true;
      }
    }

    if (existLiveUser) {
      console.log("delete existLiveUser record");
      await LiveUser.deleteOne({ userId: existUser._id });
    }

    const videoUrl = req.body.videoUrl || req.query.videoUrl || "";
    const liveType = parseInt(req.body.liveType || req.query.liveType || 0); // 0: Ordinary, 1: Live Chat
    const maxSpeakers = Math.min(parseInt(req.body.maxSpeakers || req.query.maxSpeakers || 8), 8); // Max 8
    const speakerEntryCost = parseInt(req.body.speakerEntryCost || req.query.speakerEntryCost || 0);
    const viewerEntryCost = parseInt(req.body.viewerEntryCost || req.query.viewerEntryCost || 0);

    if (!isResuming) {
      // 2. Setup new live history
      liveHistory = new LiveHistory();
      liveHistory.userId = existUser._id;
      liveHistory.startTime = moment().format("HH:mm:ss");
      liveHistory.liveType = liveType;
      liveHistory.maxSpeakers = maxSpeakers;
      liveHistory.speakerEntryCost = speakerEntryCost;
      liveHistory.viewerEntryCost = viewerEntryCost;

      if (videoUrl !== "") {
        liveHistory.videoUrl = videoUrl;
      }

      existUser.isLive = true;
      existUser.liveHistoryId = liveHistory._id;
    } else {
      // Resuming saved live
      if (videoUrl !== "") {
        liveHistory.videoUrl = videoUrl;
      }
    }

    const liveUser = new LiveUser();
    liveUser.liveHistoryId = liveHistory._id;
    liveUser.videoUrl = liveHistory.videoUrl || ""; // Save URL into active live pool
    liveUser.liveType = liveType;
    liveUser.maxSpeakers = maxSpeakers;
    liveUser.speakerEntryCost = speakerEntryCost;
    liveUser.viewerEntryCost = viewerEntryCost;
    liveUser.moderators = [existUser._id]; // Creator is the first moderator

    // Save live user data
    const liveUserData = await liveUserFunction(liveUser, existUser);
    await Promise.all([liveHistory.save(), existUser.save()]);

    // 3. Notification related logic - Notify only followers
    const followerIds = await FollowerFollowing.find({ toUserId: existUser._id }).distinct("fromUserId");

    const tokens = await User.find({
      _id: { $in: followerIds },
      isBlock: false,
      isLive: false,
      fcmToken: { $ne: null, $ne: "" },
    }).distinct("fcmToken");

    if (tokens.length !== 0) {
      // ✅ FIX: Call the init function and await it to get the actual admin instance
      const firebaseAdmin = await admin();

      if (firebaseAdmin) {
        const payload = {
          tokens: tokens,
          notification: {
            title: `${existUser.name} is live now! 🚀✨`,
            body: "📺 Tap to join the live stream and catch the action! 👉🎥👀",
            image: existUser.image || "",
          },
          data: {
            type: "LIVE",
          },
        };

        // Send Multicast Notification
        firebaseAdmin
          .messaging()
          .sendEachForMulticast(payload)
          .then((response) => {
            console.log(`Successfully sent notifications to ${response.successCount} users.`);
            if (response.failureCount > 0) {
              console.log(`${response.failureCount} notifications failed to send.`);
            }
          })
          .catch((error) => {
            console.error("Firebase Messaging Error:", error);
          });
      }
    }

    // ✅ FIX: Moved the success response to the END of the try block
    // This ensures only one response is ever sent to the client
    let agoraToken = "";
    if (liveType === 0) {
      console.log("Generating Agora Token for LiveType 0 with channel: ", liveHistory._id.toString());
      agoraToken = generateRtcToken(liveHistory._id.toString(), RtcRole.PUBLISHER);
    }

    return res.status(200).json({
      status: true,
      message: "User is live Successfully.",
      data: {
        ...liveUserData.toObject(),
        agoraToken: agoraToken,
        agoraAppId: liveType === 0 ? (process.env.AGORA_APP_ID || "") : "",
        playbackConfig: {
          autoPlay: global.settingJSON.autoPlayEnabled !== false,
          loop: true,
          isMuted: true,
          preload: true
        }
      },
    });

  } catch (error) {
    console.error("Error in liveUser:", error);

    // ✅ FIX: Check if headers were already sent to prevent server crash
    if (!res.headersSent) {
      return res.status(500).json({
        status: false,
        error: error.message || "Internal Server Error"
      });
    }
  }
};

//get live user list
exports.getliveUserList = async (req, res) => {
  try {
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;

    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be needed." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);

    if (!global.settingJSON) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    if (global.settingJSON.isFakeData) {
      console.log("fake data on");

      const [livevideo, realLive] = await Promise.all([
        Livevideo.aggregate([
          { $match: { isLive: true } },
          {
            $lookup: {
              from: "users",
              localField: "userId",
              foreignField: "_id",
              as: "user",
            },
          },
          {
            $unwind: {
              path: "$user",
              preserveNullAndEmptyArrays: false,
            },
          },
          {
            $addFields: {
              view: {
                $floor: {
                  $add: [
                    1,
                    {
                      $multiply: [50, { $rand: {} }],
                    },
                  ],
                },
              },
              liveHistoryId: null,
              isFollow: true,
            },
          },
          {
            $project: {
              _id: 1,
              isLive: 1,
              videoUrl: 1,
              name: "$user.name",
              userName: "$user.userName",
              image: "$user.image",
              isVerified: "$user.isVerified",
              countryFlagImage: "$user.countryFlagImage",
              isFake: "$user.isFake",
              liveHistoryId: 1,
              view: 1,
              isFollow: 1,
              playbackConfig: {
                autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] },
                loop: { $literal: true },
                isMuted: { $literal: true },
                preload: { $literal: false }
              }
            },
          },
        ]),
        User.aggregate([
          {
            $match: {
              isBlock: false,
              isLive: true,
              _id: { $ne: userId },
            },
          },
          {
            $lookup: {
              from: "liveusers",
              let: { liveUserId: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $eq: ["$$liveUserId", "$userId"],
                    },
                  },
                },
              ],
              as: "liveUser",
            },
          },
          {
            $unwind: {
              path: "$liveUser",
              preserveNullAndEmptyArrays: false,
            },
          },
          {
            $lookup: {
              from: "followerfollowings",
              let: { liveUserId: "$_id", requestingUserId: userId },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [{ $eq: ["$toUserId", "$$liveUserId"] }, { $eq: ["$fromUserId", "$$requestingUserId"] }],
                    },
                  },
                },
              ],
              as: "isFollow",
            },
          },
          {
            $project: {
              _id: 1,
              isLive: 1,
              name: 1,
              userName: 1,
              image: 1,
              isVerified: 1,
              countryFlagImage: 1,
              videoUrl: { $cond: [{ $eq: ["$isLive", true] }, "$liveUser.videoUrl", ""] },
              isFake: 1,
              liveHistoryId: { $cond: [{ $eq: ["$isLive", true] }, "$liveUser.liveHistoryId", null] },
              view: { $cond: [{ $eq: ["$isLive", true] }, "$liveUser.view", 0] },
              isFollow: { $cond: { if: { $gt: [{ $size: "$isFollow" }, 0] }, then: true, else: false } },
            },
          },
        ]),
      ]);

      const shuffledLiveVideo = livevideo.sort(() => Math.random() - 0.5);

      const combinedData = [...shuffledLiveVideo, ...realLive];

      const paginatedData = combinedData.slice((start - 1) * limit, start * limit);

      return res.status(200).json({
        status: true,
        message: "Retrive live user list.",
        liveUserList: paginatedData.length > 0 ? paginatedData : [],
      });
    } else {
      const data = await User.aggregate([
        {
          $match: {
            isBlock: false,
            isLive: true,
            _id: { $ne: userId },
          },
        },
        {
          $lookup: {
            from: "liveusers",
            let: { liveUserId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $eq: ["$$liveUserId", "$userId"],
                  },
                },
              },
            ],
            as: "liveUser",
          },
        },
        {
          $unwind: {
            path: "$liveUser",
            preserveNullAndEmptyArrays: false,
          },
        },
        {
          $lookup: {
            from: "followerfollowings",
            let: { liveUserId: "$_id", requestingUserId: userId },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [{ $eq: ["$toUserId", "$$liveUserId"] }, { $eq: ["$fromUserId", "$$requestingUserId"] }],
                  },
                },
              },
            ],
            as: "isFollow",
          },
        },
        {
          $project: {
            _id: 1,
            isLive: 1,
            name: 1,
            userName: 1,
            image: 1,
            isVerified: 1,
            countryFlagImage: 1,
            videoUrl: { $cond: [{ $eq: ["$isLive", true] }, "$liveUser.videoUrl", ""] },
            isFake: 1,
            liveHistoryId: { $cond: [{ $eq: ["$isLive", true] }, "$liveUser.liveHistoryId", null] },
            view: { $cond: [{ $eq: ["$isLive", true] }, "$liveUser.view", 0] },
            isFollow: { $cond: { if: { $gt: [{ $size: "$isFollow" }, 0] }, then: true, else: false } },
            playbackConfig: {
              autoPlay: { $ifNull: [global.settingJSON.autoPlayEnabled, true] },
              loop: { $literal: true },
              isMuted: { $literal: true },
              preload: { $literal: false }
            }
          },
        },
        { $skip: (start - 1) * limit },
        { $limit: limit },
      ]);

      return res.status(200).json({
        status: true,
        message: "Retrive live user list.",
        liveUserList: data.length > 0 ? data : [],
      });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// Get Agora Token for Viewers
exports.getAgoraToken = async (req, res) => {
  try {
    if (!req.query.liveHistoryId) {
      return res.status(200).json({ status: false, message: "liveHistoryId is required." });
    }

    const liveHistoryId = req.query.liveHistoryId;

    // Check if live session is active
    const liveUser = await LiveUser.findOne({ liveHistoryId: new mongoose.Types.ObjectId(liveHistoryId) });

    if (!liveUser) {
      return res.status(200).json({ status: false, message: "Live stream is not active or not found." });
    }

    if (liveUser.liveType !== 0) {
      return res.status(200).json({ status: false, message: "Agora is only supported for liveType 0." });
    }

    console.log("Generating Viewer Agora Token for channel: ", liveHistoryId);
    const agoraToken = generateRtcToken(liveHistoryId, RtcRole.SUBSCRIBER);

    return res.status(200).json({
      status: true,
      message: "Get token successfully.",
      agoraToken: agoraToken,
      agoraAppId: process.env.AGORA_APP_ID || "",
    });

  } catch (error) {
    console.error("Error in getAgoraToken:", error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};
