const PostOrVideoComment = require("../../models/postOrvideoComment.model");

//import model
const User = require("../../models/user.model");
const Post = require("../../models/post.model");
const Video = require("../../models/video.model");
const LikeHistoryOfpostOrvideoComment = require("../../models/likeHistoryOfpostOrvideoComment.model");
const Notification = require("../../models/notification.model");

//day.js
const dayjs = require("dayjs");

//mongoose
const mongoose = require("mongoose");

//private key
const admin = require("../../util/privateKey");

//create comment of particular post or video
// exports.commentOfPostOrVideo = async (req, res) => {
//   try {
//     if (!req.query.userId || !req.query.commentText || !req.query.type) {
//       return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
//     }

//     if (req.query.type === "post") {
//       if (!req.query.postId) {
//         return res.status(200).json({ status: false, message: "postId must be requried." });
//       }

//       const userId = new mongoose.Types.ObjectId(req.query.userId);
//       const postId = new mongoose.Types.ObjectId(req.query.postId);

//       const [user, post, postOrVideoComment] = await Promise.all([
//         User.findOne({ _id: userId }).lean(),
//         Post.findOne({ _id: postId }).lean(),
//         PostOrVideoComment.create({
//           userId: userId,
//           postId: postId,
//           commentText: req.query.commentText.trim(),
//         }),
//       ]);

//       if (!user) {
//         return res.status(200).json({ status: false, message: "User does not found." });
//       }

//       if (user.isBlock) {
//         return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//       }

//       if (!post) {
//         return res.status(200).json({ status: false, message: "post does not found." });
//       }

//       res.status(200).json({ status: true, message: "Comment passed on post by that user.", postOrVideoComment: postOrVideoComment });

//       const postUser = await User.findOne({ _id: post?.userId }).lean();

//       // Check if the user has an fcmToken
//       if (postUser && postUser.fcmToken && postUser.fcmToken !== null) {
//         const adminPromise = await admin;

//         const payload = {
//           token: postUser?.fcmToken,
//           notification: {
//             title: "💬 New Comment Alert! 💬",
//             body: "Hey there! A user has just commented on your post. Check it out now!",
//           },
//           data: {
//             type: "POSTCOMMENT",
//           },
//         };

//         adminPromise
//           .messaging()
//           .send(payload)
//           .then(async (response) => {
//             console.log("Successfully sent with response: ", response);

//             const notification = new Notification();
//             notification.userId = user._id; // login userId i.e., to whom notification is sent
//             notification.otherUserId = postUser._id;
//             notification.title = "💬 New Comment Alert! 💬";
//             notification.message = "Hey there! A user has just commented on your post. Check it out now!";
//             notification.image = post.mainPostImage;
//             notification.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
//             await notification.save();
//           })
//           .catch((error) => {
//             console.log("Error sending message: ", error);
//           });
//       }
//     } else if (req.query.type === "video") {
//       if (!req.query.videoId) {
//         return res.status(200).json({ status: false, message: "videoId must be requried." });
//       }

//       const userId = new mongoose.Types.ObjectId(req.query.userId);
//       const videoId = new mongoose.Types.ObjectId(req.query.videoId);

//       const [user, video, postOrVideoComment] = await Promise.all([
//         User.findOne({ _id: userId }).lean(),
//         Video.findOne({ _id: videoId }).lean(),
//         PostOrVideoComment.create({
//           userId: userId,
//           videoId: videoId,
//           commentText: req.query.commentText.trim(),
//         }),
//       ]);

//       if (!user) {
//         return res.status(200).json({ status: false, message: "User does not found." });
//       }

//       if (user.isBlock) {
//         return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//       }

//       if (!video) {
//         return res.status(200).json({ status: false, message: "video does not found." });
//       }

//       res.status(200).json({ status: true, message: "Comment passed on video by that user.", postOrVideoComment: postOrVideoComment });

//       const videoUser = await User.findOne({ _id: video.userId }).lean();

//       // Check if the user has an fcmToken
//       if (videoUser && videoUser.fcmToken && videoUser.fcmToken !== null) {
//         const adminPromise = await admin;

//         const payload = {
//           token: videoUser?.fcmToken,
//           notification: {
//             title: "💬 New Comment Alert! 💬",
//             body: "Hey there! A user has commented on your video. Check it out now!",
//           },
//           data: {
//             type: "VIDEOCOMMENT",
//           },
//         };

//         adminPromise
//           .messaging()
//           .send(payload)
//           .then(async (response) => {
//             console.log("Successfully sent with response: ", response);

//             const notification = new Notification();
//             notification.userId = user._id; // Logged-in userId to whom the notification is sent
//             notification.otherUserId = videoUser._id;
//             notification.title = "💬 New Comment Alert! 💬";
//             notification.message = "Hey there! A user has commented on your video. Check it out now!";
//             notification.image = video.videoImage;
//             notification.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
//             await notification.save();
//           })
//           .catch((error) => {
//             console.log("Error sending message: ", error);
//           });
//       }
//     } else {
//       return res.status(200).json({ status: false, message: "type must be passed valid." });
//     }
//   } catch (error) {
//     console.log(error);
//     return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
//   }
// };







// // create comment of particular post or video
// exports.commentOfPostOrVideo = async (req, res) => {
//   try {
//     if (!req.query.userId || !req.query.commentText || !req.query.type) {
//       return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
//     }

//     if (req.query.type === "post") {
//       if (!req.query.postId) {
//         return res.status(200).json({ status: false, message: "postId must be required." });
//       }

//       const userId = new mongoose.Types.ObjectId(req.query.userId);
//       const postId = new mongoose.Types.ObjectId(req.query.postId);

//       const [user, post, postOrVideoComment] = await Promise.all([
//         User.findOne({ _id: userId }).lean(),
//         Post.findOne({ _id: postId }).lean(),
//         PostOrVideoComment.create({
//           userId: userId,
//           postId: postId,
//           commentText: req.query.commentText.trim(),
//         }),
//       ]);

//       if (!user) {
//         return res.status(200).json({ status: false, message: "User does not found." });
//       }

//       if (user.isBlock) {
//         return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//       }

//       if (!post) {
//         return res.status(200).json({ status: false, message: "post does not found." });
//       }

//       // Notification logic for Post
//       const postUser = await User.findOne({ _id: post?.userId }).lean();

//       if (postUser && postUser.fcmToken && postUser.fcmToken !== "") {
//         // ✅ FIX: Await the Firebase Admin instance
//         const firebaseAdmin = await admin();

//         if (firebaseAdmin) {
//           const payload = {
//             token: postUser?.fcmToken,
//             notification: {
//               title: "💬 New Comment Alert! 💬",
//               body: "Hey there! A user has just commented on your post. Check it out now!",
//             },
//             data: {
//               type: "POSTCOMMENT",
//             },
//           };

//           firebaseAdmin
//             .messaging()
//             .send(payload)
//             .then(async (response) => {
//               console.log("Post comment notification sent: ", response);

//               const notification = new Notification();
//               notification.userId = postUser._id; // Recipient
//               notification.otherUserId = userId;   // Sender (user who commented)
//               notification.title = "💬 New Comment Alert! 💬";
//               notification.message = "Hey there! A user has just commented on your post. Check it out now!";
//               notification.image = post.mainPostImage || "";
//               notification.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
//               await notification.save();
//             })
//             .catch((error) => {
//               console.log("Error sending post notification: ", error);
//             });
//         }
//       }

//       // ✅ FIX: Move success response here to prevent ERR_HTTP_HEADERS_SENT
//       return res.status(200).json({ 
//         status: true, 
//         message: "Comment passed on post by that user.", 
//         postOrVideoComment: postOrVideoComment 
//       });

//     } else if (req.query.type === "video") {
//       if (!req.query.videoId) {
//         return res.status(200).json({ status: false, message: "videoId must be required." });
//       }

//       const userId = new mongoose.Types.ObjectId(req.query.userId);
//       const videoId = new mongoose.Types.ObjectId(req.query.videoId);

//       const [user, video, postOrVideoComment] = await Promise.all([
//         User.findOne({ _id: userId }).lean(),
//         Video.findOne({ _id: videoId }).lean(),
//         PostOrVideoComment.create({
//           userId: userId,
//           videoId: videoId,
//           commentText: req.query.commentText.trim(),
//         }),
//       ]);

//       if (!user) {
//         return res.status(200).json({ status: false, message: "User does not found." });
//       }

//       if (user.isBlock) {
//         return res.status(200).json({ status: false, message: "you are blocked by the admin." });
//       }

//       if (!video) {
//         return res.status(200).json({ status: false, message: "video does not found." });
//       }

//       // Notification logic for Video
//       const videoUser = await User.findOne({ _id: video.userId }).lean();

//       if (videoUser && videoUser.fcmToken && videoUser.fcmToken !== "") {
//         // ✅ FIX: Await the Firebase Admin instance
//         const firebaseAdmin = await admin();

//         if (firebaseAdmin) {
//           const payload = {
//             token: videoUser?.fcmToken,
//             notification: {
//               title: "💬 New Comment Alert! 💬",
//               body: "Hey there! A user has commented on your video. Check it out now!",
//             },
//             data: {
//               type: "VIDEOCOMMENT",
//             },
//           };

//           firebaseAdmin
//             .messaging()
//             .send(payload)
//             .then(async (response) => {
//               console.log("Video comment notification sent: ", response);

//               const notification = new Notification();
//               notification.userId = videoUser._id; // Recipient
//               notification.otherUserId = userId;    // Sender
//               notification.title = "💬 New Comment Alert! 💬";
//               notification.message = "Hey there! A user has commented on your video. Check it out now!";
//               notification.image = video.videoImage || "";
//               notification.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
//               await notification.save();
//             })
//             .catch((error) => {
//               console.log("Error sending video notification: ", error);
//             });
//         }
//       }

//       // ✅ FIX: Move success response here
//       return res.status(200).json({ 
//         status: true, 
//         message: "Comment passed on video by that user.", 
//         postOrVideoComment: postOrVideoComment 
//       });

//     } else {
//       return res.status(200).json({ status: false, message: "type must be passed valid." });
//     }
//   } catch (error) {
//     console.error("Comment Error:", error);
//     if (!res.headersSent) {
//         return res.status(500).json({ 
//             status: false, 
//             message: error.message || "Internal Server Error" 
//         });
//     }
//   }
// };
// create comment of particular post or video
exports.commentOfPostOrVideo = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.commentText || !req.query.type) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const commentText = req.query.commentText.trim();
    const replyTo = req.query.replyTo ? new mongoose.Types.ObjectId(req.query.replyTo) : null;

    // --- MENTION PARSING ---
    // Extract @username from text
    const mentionRegex = /@(\w+)/g;
    const mentionedUsernames = [];
    let match;
    while ((match = mentionRegex.exec(commentText)) !== null) {
      mentionedUsernames.push(match[1]);
    }

    // Find mentioned users
    const mentionedUsers = await User.find({ userName: { $in: mentionedUsernames } }).select("_id name fcmToken image");
    const mentionedUserIds = mentionedUsers.map(u => u._id);


    // --- CASE 1: COMMENT ON POST ---
    if (req.query.type === "post") {
      if (!req.query.postId) {
        return res.status(200).json({ status: false, message: "postId must be required." });
      }

      const postId = new mongoose.Types.ObjectId(req.query.postId);

      // 1. Validate and Create Comment
      const [user, post] = await Promise.all([
        User.findOne({ _id: userId }).lean(),
        Post.findOne({ _id: postId }).lean()
      ]);

      if (!user) return res.status(200).json({ status: false, message: "User not found." });
      if (user.isBlock) return res.status(200).json({ status: false, message: "You are blocked." });
      if (!post) return res.status(200).json({ status: false, message: "Post not found." });

      const postOrVideoComment = await PostOrVideoComment.create({
        userId,
        postId,
        commentText,
        replyTo,
        uploaderId: post.userId,
        mentions: mentionedUserIds
      });


      // 2. ✅ ATOMIC UPDATE: Increment post commentCount
      await Post.findByIdAndUpdate(postId, { $inc: { commentCount: 1 } });

      // 3. Notification Logic
      // Update User Interests (Dynamic boost for commenting)
      if (user && post.hashTagId && Array.isArray(post.hashTagId)) {
        const pointBoost = 3; // 3 points for a comment
        const currentUserObj = await User.findById(userId); // Get fresh user object to update
        if (currentUserObj) {
          post.hashTagId.forEach(tagId => {
            const interestIndex = currentUserObj.interests.findIndex(i => i.hashTagId.toString() === tagId.toString());
            if (interestIndex > -1) {
              currentUserObj.interests[interestIndex].score += pointBoost;
            } else {
              currentUserObj.interests.push({ hashTagId: tagId, score: pointBoost });
            }
          });
          await currentUserObj.save();
        }
      }

      // a. Notify Owner (ignore if owner is self)
      if (post.userId.toString() !== userId.toString()) {
        sendCommentNotification(post.userId, userId, "post", post.mainPostImage, postId, postOrVideoComment._id, post.userId);
      }

      // b. Notify Mentioned Users
      mentionedUsers.forEach(mentionedUser => {
        if (mentionedUser._id.toString() !== userId.toString()) {
          sendMentionNotification(mentionedUser, user, "post", post.mainPostImage, postId, postOrVideoComment._id, post.userId);
        }
      });

      // c. Notify Reply Parent (if replyTo exists)
      if (replyTo) {
        const parentComment = await PostOrVideoComment.findById(replyTo).populate("userId");
        if (parentComment && parentComment.userId._id.toString() !== userId.toString()) {
          sendReplyNotification(parentComment.userId, user, "post", post.mainPostImage, postId, postOrVideoComment._id, post.userId);
        }
      }


      return res.status(200).json({
        status: true,
        message: "Comment passed on post.",
        postOrVideoComment
      });

      // --- CASE 2: COMMENT ON VIDEO ---
    } else if (req.query.type === "video") {
      if (!req.query.videoId) {
        return res.status(200).json({ status: false, message: "videoId must be required." });
      }

      const videoId = new mongoose.Types.ObjectId(req.query.videoId);

      const [user, video] = await Promise.all([
        User.findOne({ _id: userId }).lean(),
        Video.findOne({ _id: videoId }).lean()
      ]);

      if (!user) return res.status(200).json({ status: false, message: "User not found." });
      if (user.isBlock) return res.status(200).json({ status: false, message: "You are blocked." });
      if (!video) return res.status(200).json({ status: false, message: "Video not found." });

      const postOrVideoComment = await PostOrVideoComment.create({
        userId,
        videoId,
        commentText,
        replyTo,
        uploaderId: video.userId,
        mentions: mentionedUserIds
      });


      // 2. ✅ ATOMIC UPDATE: Increment video commentCount
      await Video.findByIdAndUpdate(videoId, { $inc: { commentCount: 1 } });

      // 3. Notification Logic
      // Update User Interests (Dynamic boost for commenting)
      if (user && video.hashTagId && Array.isArray(video.hashTagId)) {
        const pointBoost = 3; // 3 points for a comment
        const currentUserObj = await User.findById(userId);
        if (currentUserObj) {
          video.hashTagId.forEach(tagId => {
            const interestIndex = currentUserObj.interests.findIndex(i => i.hashTagId.toString() === tagId.toString());
            if (interestIndex > -1) {
              currentUserObj.interests[interestIndex].score += pointBoost;
            } else {
              currentUserObj.interests.push({ hashTagId: tagId, score: pointBoost });
            }
          });
          await currentUserObj.save();
        }
      }

      // a. Notify Owner
      if (video.userId.toString() !== userId.toString()) {
        sendCommentNotification(video.userId, userId, "video", video.videoImage, videoId, postOrVideoComment._id, video.userId);
      }

      // b. Notify Mentioned Users
      mentionedUsers.forEach(mentionedUser => {
        if (mentionedUser._id.toString() !== userId.toString()) {
          sendMentionNotification(mentionedUser, user, "video", video.videoImage, videoId, postOrVideoComment._id, video.userId);
        }
      });

      // c. Notify Reply Parent
      if (replyTo) {
        const parentComment = await PostOrVideoComment.findById(replyTo).populate("userId");
        if (parentComment && parentComment.userId._id.toString() !== userId.toString()) {
          sendReplyNotification(parentComment.userId, user, "video", video.videoImage, videoId, postOrVideoComment._id, video.userId);
        }
      }

      return res.status(200).json({
        status: true,
        message: "Comment passed on video.",
        postOrVideoComment
      });

    } else {
      return res.status(200).json({ status: false, message: "Invalid type passed." });
    }
  } catch (error) {
    console.error("Comment Error:", error);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
  }
};

// --- HELPER 1: Standard Comment Notification ---
async function sendCommentNotification(ownerId, senderId, type, image, contentId, commentId, uploaderId) {
  try {
    const [owner, sender] = await Promise.all([
      User.findById(ownerId).lean(),
      User.findById(senderId).lean()
    ]);

    if (!owner || !owner.fcmToken) return;

    const { sendNotification } = require("../../util/notificationHelper");

    const title = "New Comment! 💬";
    const body = `Hey! ${sender ? sender.name : 'A user'} has commented on your ${type}. Check it out!`;

    await sendNotification({
      userId: ownerId,
      title,
      body,
      type: "POSTCOMMENT",
      contentId: contentId.toString(),
      senderId: senderId.toString(),
      senderName: sender ? sender.name : "A user",
      senderImage: sender ? (sender.image || "") : "",
      image: image || "", // Rich notification!
      ownerId: uploaderId.toString(),
      fcmToken: owner.fcmToken,
    });
  } catch (err) {
    console.log("Notification helper error:", err.message);
  }
}


// --- HELPER 2: Mention Notification ---
async function sendMentionNotification(mentionedUser, sender, type, image, contentId, commentId, uploaderId) {
  try {
    if (!mentionedUser || !mentionedUser.fcmToken) return;

    const { sendNotification } = require("../../util/notificationHelper");

    const title = "You're Mentioned! 📣";
    const body = `${sender.name} mentioned you in a comment: "${type === 'video' ? 'Video' : 'Post'}"`;

    await sendNotification({
      userId: mentionedUser._id,
      title,
      body,
      type: "MENTION",
      contentId: contentId.toString(),
      senderId: sender._id.toString(),
      senderName: sender.name,
      senderImage: sender.image || "",
      image: image || "", // Rich notification!
      ownerId: uploaderId.toString(),
      fcmToken: mentionedUser.fcmToken,
    });
  } catch (err) {
    console.log("Mention notification error:", err.message);
  }
}


// --- HELPER 3: Reply Notification ---
async function sendReplyNotification(parentAuthor, sender, type, image, contentId, commentId, uploaderId) {
  try {
    if (!parentAuthor || !parentAuthor.fcmToken) return;

    const { sendNotification } = require("../../util/notificationHelper");

    const title = "New Reply! ↩️";
    const body = `${sender.name} replied to your comment.`;

    await sendNotification({
      userId: parentAuthor._id,
      title,
      body,
      type: "COMMENT", // Use COMMENT as base type or separate enum if needed
      contentId: contentId.toString(),
      senderId: sender._id.toString(),
      senderName: sender.name,
      senderImage: sender.image || "",
      image: image || "", // Rich notification!
      ownerId: uploaderId.toString(),
      fcmToken: parentAuthor.fcmToken,
    });
  } catch (err) {
    console.log("Reply notification error:", err.message);
  }
}




//create like or dislike of particular comment
exports.likeOrDislikeOfComment = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.postOrVideoCommentId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const postOrVideoCommentId = new mongoose.Types.ObjectId(req.query.postOrVideoCommentId);

    const [user, postOrVideoComment, alreadylikedPostOrVideoComment] = await Promise.all([
      User.findOne({ _id: userId }).lean(),
      PostOrVideoComment.findById(postOrVideoCommentId),
      LikeHistoryOfpostOrvideoComment.findOne({
        userId: userId,
        postOrvideoCommentId: postOrVideoCommentId,
      }),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by admin." });
    }

    if (!postOrVideoComment) {
      return res.status(200).json({ status: false, message: "postOrVideoComment does not found." });
    }

    if (alreadylikedPostOrVideoComment) {
      await LikeHistoryOfpostOrvideoComment.deleteOne({
        userId: user._id,
        postOrvideoCommentId: postOrVideoComment._id,
      });

      return res.status(200).json({
        status: true,
        message: "The comment was marked with a dislike by the user.",
        isLike: false,
      });
    } else {
      console.log("else");

      let post, video;
      const likeHistoryOfpostOrvideoComment = new LikeHistoryOfpostOrvideoComment();
      if (postOrVideoComment.postId !== null) {
        post = await Post.findById(postOrVideoComment.postId);
        likeHistoryOfpostOrvideoComment.postId = post?._id;
      } else {
        video = await Video.findById(postOrVideoComment.videoId);
        likeHistoryOfpostOrvideoComment.videoId = video?._id;
      }

      likeHistoryOfpostOrvideoComment.userId = user._id;
      likeHistoryOfpostOrvideoComment.postOrvideoCommentId = postOrVideoComment._id;
      await likeHistoryOfpostOrvideoComment.save();

      return res.status(200).json({
        status: true,
        message: "The comment was marked with a like by the user.",
        isLike: true,
      });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//delete comment
exports.deleteComment = async (req, res) => {
  try {
    if (!req.query.commentId || !req.query.userId) {
      return res.status(200).json({ status: false, message: "Oops! Invalid details." });
    }

    const commentId = new mongoose.Types.ObjectId(req.query.commentId);
    const userId = new mongoose.Types.ObjectId(req.query.userId);

    const comment = await PostOrVideoComment.findById(commentId);

    if (!comment) {
      return res.status(200).json({ status: false, message: "Comment not found." });
    }

    if (comment.userId.toString() !== userId.toString()) {
      return res.status(200).json({ status: false, message: "You are not authorized to delete this comment." });
    }

    await Promise.all([
      PostOrVideoComment.deleteOne({ _id: commentId }),
      PostOrVideoComment.deleteMany({ replyTo: commentId }), // Cascade delete replies
      LikeHistoryOfpostOrvideoComment.deleteMany({ postOrvideoCommentId: commentId })
    ]);

    if (comment.postId) {
      await Post.findByIdAndUpdate(comment.postId, { $inc: { commentCount: -1 } });
    } else if (comment.videoId) {
      await Video.findByIdAndUpdate(comment.videoId, { $inc: { commentCount: -1 } });
    }

    return res.status(200).json({ status: true, message: "Comment deleted successfully." });

  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//get all comments for particular video or post
exports.getpostOrvideoComments = async (req, res) => {
  try {
    if (!req.query.userId || !req.query.type) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    if (req.query.type === "post") {
      if (!req.query.postId) {
        return res.status(200).json({ status: false, message: "postId must be requried." });
      }

      let now = dayjs();

      const userId = new mongoose.Types.ObjectId(req.query.userId);
      const postId = new mongoose.Types.ObjectId(req.query.postId);

      const [user, post, postOrVideoComment] = await Promise.all([
        User.findOne({ _id: userId }).lean(),
        Post.findOne({ _id: postId }).lean(),
        PostOrVideoComment.aggregate([
          {
            $match: { postId: postId, videoId: null },
          },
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
            $lookup: {
              from: "likehistoryofpostorvideocomments",
              localField: "_id",
              foreignField: "postOrvideoCommentId",
              as: "totalLikes",
            },
          },
          {
            $lookup: {
              from: "likehistoryofpostorvideocomments",
              let: {
                postOrvideoCommentId: "$_id",
                userId: userId,
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [{ $eq: ["$postOrvideoCommentId", "$$postOrvideoCommentId"] }, { $eq: ["$userId", "$$userId"] }],
                    },
                  },
                },
              ],
              as: "likeHistory",
            },
          },
          {
            $project: {
              userId: "$user._id",
              name: "$user.name",
              userName: "$user.userName",
              userImage: "$user.image",
              isVerified: "$user.isVerified",
              commentText: 1,
              createdAt: 1,
              replyTo: 1, // Project replyTo for threaded comments
              totalLikes: { $size: "$totalLikes" },
              isLike: { $cond: { if: { $gt: [{ $size: "$likeHistory" }, 0] }, then: true, else: false } },
              time: {
                $let: {
                  vars: {
                    timeDiff: { $subtract: [now.toDate(), "$createdAt"] },
                  },
                  in: {
                    $concat: [
                      {
                        $switch: {
                          branches: [
                            {
                              case: { $gte: ["$$timeDiff", 31536000000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 31536000000] } } }, " years ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 2592000000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 2592000000] } } }, " months ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 604800000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 604800000] } } }, " weeks ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 86400000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 86400000] } } }, " days ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 3600000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 3600000] } } }, " hours ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 60000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 60000] } } }, " minutes ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 1000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 1000] } } }, " seconds ago"] },
                            },
                            { case: true, then: "Just now" },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
          { $sort: { createdAt: -1 } },
        ]),
      ]);

      if (!user) {
        return res.status(200).json({ status: false, message: "User does not found." });
      }

      if (user.isBlock) {
        return res.status(200).json({ status: false, message: "you are blocked by the admin." });
      }

      if (!post) {
        return res.status(200).json({ status: false, message: "post does not found." });
      }

      return res.status(200).json({ status: true, message: "Comments for particular post.", postOrVideoComment: postOrVideoComment });
    } else if (req.query.type === "video") {
      if (!req.query.videoId) {
        return res.status(200).json({ status: false, message: "videoId must be requried." });
      }

      let now = dayjs();

      const userId = new mongoose.Types.ObjectId(req.query.userId);
      const videoId = new mongoose.Types.ObjectId(req.query.videoId);

      const [user, video, postOrVideoComment] = await Promise.all([
        User.findOne({ _id: userId }).lean(),
        Video.findOne({ _id: videoId }).lean(),
        PostOrVideoComment.aggregate([
          {
            $match: { videoId: videoId, postId: null },
          },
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
            $lookup: {
              from: "likehistoryofpostorvideocomments",
              localField: "_id",
              foreignField: "postOrvideoCommentId",
              as: "totalLikes",
            },
          },
          {
            $lookup: {
              from: "likehistoryofpostorvideocomments",
              let: {
                postOrvideoCommentId: "$_id",
                userId: userId,
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [{ $eq: ["$postOrvideoCommentId", "$$postOrvideoCommentId"] }, { $eq: ["$userId", "$$userId"] }],
                    },
                  },
                },
              ],
              as: "likeHistory",
            },
          },
          {
            $project: {
              userId: "$user._id",
              name: "$user.name",
              userName: "$user.userName",
              userImage: "$user.image",
              commentText: 1,
              createdAt: 1,
              replyTo: 1,
              totalLikes: { $size: "$totalLikes" },
              isLike: { $cond: { if: { $gt: [{ $size: "$likeHistory" }, 0] }, then: true, else: false } },
              time: {
                $let: {
                  vars: {
                    timeDiff: { $subtract: [now.toDate(), "$createdAt"] },
                  },
                  in: {
                    $concat: [
                      {
                        $switch: {
                          branches: [
                            {
                              case: { $gte: ["$$timeDiff", 31536000000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 31536000000] } } }, " years ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 2592000000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 2592000000] } } }, " months ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 604800000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 604800000] } } }, " weeks ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 86400000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 86400000] } } }, " days ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 3600000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 3600000] } } }, " hours ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 60000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 60000] } } }, " minutes ago"] },
                            },
                            {
                              case: { $gte: ["$$timeDiff", 1000] },
                              then: { $concat: [{ $toString: { $floor: { $divide: ["$$timeDiff", 1000] } } }, " seconds ago"] },
                            },
                            { case: true, then: "Just now" },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
          { $sort: { createdAt: -1 } },
        ]),
      ]);

      if (!user) {
        return res.status(200).json({ status: false, message: "User does not found." });
      }

      if (user.isBlock) {
        return res.status(200).json({ status: false, message: "you are blocked by the admin." });
      }

      if (!video) {
        return res.status(200).json({ status: false, message: "video does not found." });
      }

      return res.status(200).json({ status: true, message: "Comments for particular video.", postOrVideoComment: postOrVideoComment });
    } else {
      return res.status(200).json({ status: false, message: "type must be passed valid." });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};
