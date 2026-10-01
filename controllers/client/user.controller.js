const User = require("../../models/user.model");
const bcrypt = require("bcryptjs");
const FollowerFollowing = require("../../models/followerFollowing.model");
const LikeHistoryOfPostOrVideo = require("../../models/likeHistoryOfpostOrvideo.model");
const History = require("../../models/history.model");
const SearchHistory = require("../../models/searchHistory.model");
const Notification = require("../../models/notification.model");
const ChatTopic = require("../../models/chatTopic.model");
const Chat = require("../../models/chat.model");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const PostOrVideoComment = require("../../models/postOrvideoComment.model");
const LikeHistoryOfpostOrvideoComment = require("../../models/likeHistoryOfpostOrvideoComment.model");
const Report = require("../../models/report.model");
const HashTagUsageHistory = require("../../models/hashTagUsageHistory.model");
const WatchHistory = require("../../models/watchHistory.model");
const Complaint = require("../../models/complaint.model");
const WithdrawRequest = require("../../models/withDrawRequest.model");
const VerificationRequest = require("../../models/verificationRequest.model");
const SongFavorite = require("../../models/songFavorite.model");
const LiveHistory = require("../../models/liveHistory.model");
const LiveUser = require("../../models/liveUser.model");
const LiveView = require("../../models/liveView.model");
const ChatRequestTopic = require("../../models/chatRequestTopic.model");
const ChatRequest = require("../../models/chatRequest.model");
const ProfileView = require("../../models/profileView.model");
const mongoose = require("mongoose");
const ReferralClick = require("../../models/referralClick.model");
const fs = require("fs");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");
const Cryptr = require("cryptr");
const cryptr = new Cryptr("myTotallySecretKey");

// Storage Service
const storageService = require("../../services/storage/StorageService");

const { deleteFile } = require("../../util/deletefile");
const { generateUniqueId } = require("../../util/generateUniqueId");
const { generateHistoryUniqueId } = require("../../util/generateHistoryUniqueId");
const admin = require("../../util/privateKey");
const ModerationService = require("../../services/moderation.service");

const userFunction = async (user, data_) => {
  const data = data_.body;
  const file = data_.file;

  user.name = data?.name ? data?.name?.trim() : user.name;

  // Enforce unique username on creation
  let baseUserName = data?.userName ? data.userName.trim() : "";
  if (!baseUserName && data?.email) {
    baseUserName = data.email.split("@")[0];
  }
  if (!baseUserName && data?.name) {
    baseUserName = data.name.trim();
  }
  if (!baseUserName) {
    baseUserName = "user";
  }

  // Clean username: remove spaces, dots and special characters, keep only alphanumerics and underscores
  baseUserName = baseUserName.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase();
  // Strip leading underscores
  baseUserName = baseUserName.replace(/^_+/, "");
  // Strip trailing underscores
  baseUserName = baseUserName.replace(/_+$/, "");
  // Replace consecutive underscores with a single underscore
  baseUserName = baseUserName.replace(/__+/g, "_");
  if (!baseUserName) {
    baseUserName = "user";
  }

  const isNewRecord = user.isNew || !user.userName;
  if (isNewRecord) {
    let candidate = baseUserName;
    let exists = await User.findOne({ userName: candidate });
    if (exists) {
      let unique = false;
      let attempts = 0;
      while (!unique && attempts < 100) {
        attempts++;
        const suffix = Math.floor(10 + Math.random() * 90); // 2-digit suffix (10-99)
        const checkName = `${candidate}${suffix}`;
        const checkExists = await User.findOne({ userName: checkName });
        if (!checkExists) {
          candidate = checkName;
          unique = true;
        }
      }
      if (!unique) {
        candidate = `${candidate}${Date.now()}`;
      }
    }
    user.userName = candidate;
  } else {
    if (data?.userName && data.userName.trim() !== user.userName) {
      const cleanInput = data.userName.trim().toLowerCase();
      const usernameRegex = /^[a-zA-Z0-9]+(_[a-zA-Z0-9]+)*$/;
      if (usernameRegex.test(cleanInput)) {
        const checkExists = await User.findOne({ userName: cleanInput, _id: { $ne: user._id } });
        if (!checkExists) {
          user.userName = cleanInput;
        }
      }
    }
  }

  user.gender = data?.gender ? data?.gender?.toLowerCase().trim() : user.gender;
  user.bio = data?.bio ? data?.bio?.trim() : user.bio;
  user.age = data?.age ? data?.age : user.age;

  if (file) {
    if (user.image && !user.image.includes("male.png") && !user.image.includes("female.png")) {
      await storageService.deleteFile(user.image);
    }
    const uploadResult = await storageService.uploadFile(file, "users");
    user.image = uploadResult.url;
  } else {
    // Only set default image if user doesn't have one or currently has a default one
    const isDefaultImage = !user.image || user.image === "storage/male.png" || user.image === "storage/female.png" || user.image === "";
    if (isDefaultImage) {
      if (user.gender?.toLowerCase()?.trim() === "male") {
        user.image = "storage/male.png";
      } else if (user.gender?.toLowerCase()?.trim() === "female") {
        user.image = "storage/female.png";
      }
    }
  }

  user.email = data?.email ? data?.email?.trim() : user.email;
  user.mobileNumber = data.mobileNumber ? data.mobileNumber : user.mobileNumber;

  user.countryFlagImage = data.countryFlagImage ? data.countryFlagImage : user.countryFlagImage;
  user.country = data.country ? data.country : user.country;
  user.ipAddress = data.ipAddress ? data.ipAddress : user.ipAddress;

  user.loginType = data.loginType ? data.loginType : user.loginType;
  user.identity = data.identity ? data.identity : user.identity;
  user.fcmToken = data.fcmToken ? data.fcmToken : user.fcmToken;
  user.uniqueId = !user.uniqueId ? await generateUniqueId() : user.uniqueId;

  await user.save();
  return user;
};

exports.checkUser = async (req, res) => {
  try {
    if (!req.query.firebaseToken) {
      return res.status(200).json({ status: false, message: "firebaseToken is required for security." });
    }

    // Verify Firebase token and extract UID
    let firebaseUID;
    try {
      const firebaseAdmin = await admin();
      const decodedToken = await firebaseAdmin.auth().verifyIdToken(req.query.firebaseToken);
      firebaseUID = decodedToken.uid;
    } catch (tokenError) {
      console.error("Firebase token verification failed:", tokenError);
      return res.status(200).json({ status: false, message: "Invalid firebase token." });
    }

    // Check if user exists with Firebase UID
    const user = await User.findOne({ identity: firebaseUID, loginType: 3 });
    if (user) {
      return res.status(200).json({
        status: true,
        message: "User login Successfully.",
        isLogin: true,
      });
    } else {
      return res.status(200).json({
        status: true,
        message: "User must have to sign up.",
        isLogin: false,
      });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

exports.loginOrSignUp = async (req, res) => {
  try {
    if (!req.body.loginType || !req.body.fcmToken) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!!" });
    }

    const loginType = parseInt(req.body.loginType);
    const identity = req.body.identity;
    const firebaseToken = req.body.firebaseToken;

    let userQuery;

    if (loginType === 1) { // Mobile Number
      if (!req.body.mobileNumber) {
        return res.status(200).json({ status: false, message: "mobileNumber must be required." });
      }
      userQuery = await User.findOne({ mobileNumber: req.body.mobileNumber?.trim() });
    } else if (loginType === 2) { // Email/Google
      if (!req.body.email) {
        return res.status(200).json({ status: false, message: "email must be required." });
      }
      userQuery = await User.findOne({ email: req?.body?.email?.trim() });
    } else if (loginType === 3) { // Firebase Email Auth - SECURE
      // SECURITY: Firebase token is MANDATORY for login type 3
      if (!firebaseToken) {
        if (req.file) deleteFile(req.file);
        return res.status(200).json({ status: false, message: "firebaseToken is required for this login type." });
      }

      // Verify Firebase ID Token and extract secure UID
      let decodedToken;
      try {
        const firebaseAdmin = await admin();
        decodedToken = await firebaseAdmin.auth().verifyIdToken(firebaseToken);
      } catch (tokenError) {
        if (req.file) deleteFile(req.file);
        console.error("Firebase token verification failed:", tokenError);
        return res.status(200).json({ status: false, message: "Invalid firebase token." });
      }

      // SECURITY: Use Firebase UID instead of device ID
      const firebaseUID = decodedToken.uid;
      const firebaseEmail = decodedToken.email;
      const emailVerified = decodedToken.email_verified;

      // Override identity with Firebase UID (not device ID)
      req.body.identity = firebaseUID;
      // Override email with verified Firebase email
      req.body.email = firebaseEmail;

      // Look up user by Firebase UID
      userQuery = await User.findOne({ identity: firebaseUID, loginType: 3 });
    } else {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "loginType must be valid." });
    }

    let user = userQuery;

    if (user) {
      console.log("User already exists, logging in...");

      if (user.isBlock) {
        return res.status(200).json({ status: false, message: "You are blocked by the admin." });
      }

      // Update token, IP and last login
      user.fcmToken = req.body.fcmToken ? req.body.fcmToken : user.fcmToken;
      user.ipAddress = req.body.ipAddress ? req.body.ipAddress : user.ipAddress;
      user.lastlogin = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });

      // SECURITY: For loginType 3, ensure email is updated if it comes from verified Firebase token
      if (loginType === 3 && req.body.email) {
        user.email = req.body.email;
      }

      await user.save();

      return res.status(200).json({
        status: true,
        message: "The user has successfully logged in.",
        user: user,
        signUp: false,
      });

    } else {
      console.log("User signup: Creating new account...");

      const uniqueId = generateHistoryUniqueId();
      const bonusCoins = global.settingJSON?.loginBonus ? global.settingJSON.loginBonus : 5000;

      const newUser = new User();
      newUser.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
      newUser.coin = bonusCoins;
      newUser.fcmToken = req.body.fcmToken;
      newUser.loginType = loginType;
      newUser.identity = identity;

      // Handle referral linking (Direct Numeric uniqueId or fallback Hex ID)
      let inviter = null;
      if (req.body.referredBy) {
        inviter = await User.findOne({ uniqueId: req.body.referredBy });
        if (!inviter && mongoose.Types.ObjectId.isValid(req.body.referredBy)) {
          inviter = await User.findById(req.body.referredBy);
        }
      }

      // If no direct referral, perform deferred deep link fingerprint matching (IP + User-Agent within last hour)
      if (!inviter) {
        const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
        const userAgent = req.headers["user-agent"] || "";
        const clickMatch = await ReferralClick.findOne({ ipAddress: ip, userAgent: userAgent }).sort({ createdAt: -1 });
        if (clickMatch) {
          newUser.referredBy = clickMatch.inviterId;
          console.log(`Deferred deep link match found! Referred by: ${clickMatch.inviterId}`);
        }
      } else {
        newUser.referredBy = inviter._id;
        console.log(`User linked as referred by: ${inviter._id} (${inviter.uniqueId})`);
      }

      const savedUser = await userFunction(newUser, req);

      await History.create({
        otherUserId: savedUser._id,
        coin: bonusCoins,
        uniqueId: uniqueId,
        type: 5,
        date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
      });

      // --- WELCOME NOTIFICATION ---
      if (savedUser.fcmToken && savedUser.fcmToken !== "") {
        const { sendNotification } = require("../../util/notificationHelper");
        sendNotification({
          userId: savedUser._id,
          title: "🎁 Welcome Bonus! 🎁",
          body: "✨ Congratulations! You have received a login bonus. Thank you for joining us.",
          type: "LOGINBONUS",
          contentId: savedUser._id.toString(),
          senderId: savedUser._id.toString(),
          senderName: savedUser.name || savedUser.userName,
          senderImage: savedUser.image || "",
          fcmToken: savedUser.fcmToken,
        });
      }


      return res.status(200).json({
        status: true,
        message: "A new user has registered an account.",
        signUp: true,
        user: savedUser,
      });
    }
  } catch (error) {
    if (req.file) deleteFile(req.file);
    console.error("Login/SignUp Error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        status: false,
        message: error.message || "Internal Server Error"
      });
    }
  }
};

exports.getLinkedDevices = async (req, res) => {
  try {
    res.status(200).json({ linkedDevices: req.user.linkedDevices });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

exports.removeDevice = async (req, res) => {
  try {
    const { deviceId } = req.body;
    req.user.linkedDevices = req.user.linkedDevices.filter(
      (device) => device !== deviceId
    );
    await req.user.save();
    res.status(200).json({ message: "Device removed successfully" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ status: false, message: "New password and confirm password do not match." });
    }

    const isMatch = await bcrypt.compare(oldPassword, req.user.password);
    if (!isMatch) {
      return res.status(400).json({ status: false, message: "Invalid old password." });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    req.user.password = hashedPassword;
    req.user.recoveryKey = cryptr.encrypt(newPassword);
    await req.user.save();

    return res.status(200).json({ status: true, message: "Password changed successfully" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: "Internal server error" });
  }
};

exports.recoverAccount = async (req, res) => {
  try {
    const { username, recoveryKey, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ status: false, message: "Passwords do not match." });
    }

    const user = await User.findOne({ userName: username, loginType: 3 });
    if (!user) {
      return res.status(400).json({ status: false, message: "User not found." });
    }

    const decryptedKey = cryptr.decrypt(user.recoveryKey);
    if (decryptedKey !== recoveryKey) {
      return res.status(400).json({ status: false, message: "Invalid recovery key." });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.recoveryKey = cryptr.encrypt(newPassword);
    await user.save();

    return res.status(200).json({ status: true, message: "Password changed successfully" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: "Internal server error" });
  }
};

exports.regenerateRecoveryKey = async (req, res) => {
  try {
    const { password } = req.body;
    const isMatch = await bcrypt.compare(password, req.user.password);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const recoveryKey = cryptr.encrypt(password);
    req.user.recoveryKey = recoveryKey;
    await req.user.save();
    res.status(200).json({ message: "Recovery key regenerated successfully", recoveryKey });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const optimizeProfileImage = async (file) => {
  if (!file || !file.path) return null;
  const originalPath = file.path;
  const timestamp = Date.now();
  const optimizedFileName = `storage/opt_user_${timestamp}_${Math.floor(Math.random() * 1000)}.jpg`;
  const optimizedPath = path.resolve(optimizedFileName);

  try {
    await new Promise((resolve, reject) => {
      ffmpeg(originalPath)
        .outputOptions(["-vf scale='min(720,iw)':-2", "-q:v 8"]) // scale max 720px, quality ~50-60%
        .on("end", resolve)
        .on("error", reject)
        .save(optimizedPath);
    });

    // Delete original file from local temp folder after successful optimization
    if (fs.existsSync(originalPath)) {
      fs.unlinkSync(originalPath);
    }

    return {
      path: optimizedPath,
      filename: path.basename(optimizedFileName),
      mimetype: "image/jpeg"
    };
  } catch (err) {
    console.error("Image optimization failed, falling back to original file:", err);
    return file;
  }
};

exports.update = async (req, res) => {
  try {
    const cleanUploadedFiles = () => {
      if (req.files) {
        if (req.files.image && req.files.image[0]) {
          try { if (fs.existsSync(req.files.image[0].path)) fs.unlinkSync(req.files.image[0].path); } catch (e) { }
        }
        if (req.files.coverImage && req.files.coverImage[0]) {
          try { if (fs.existsSync(req.files.coverImage[0].path)) fs.unlinkSync(req.files.coverImage[0].path); } catch (e) { }
        }
      }
    };

    if (!req.query.userId) {
      cleanUploadedFiles();
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const user = await User.findOne({ _id: req.query.userId });
    if (!user) {
      cleanUploadedFiles();
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      cleanUploadedFiles();
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    // Avatar image
    if (req.files && req.files.image && req.files.image[0]) {
      const isNSFW = await ModerationService.moderateImage(req.files.image[0].path);
      if (isNSFW) {
        cleanUploadedFiles();
        return res.status(200).json({ status: false, message: "Sensitive content detected in profile image. Please choose another image." });
      }
      if (user.image && !user.image.includes("male.png") && !user.image.includes("female.png")) {
        await storageService.deleteFile(user.image);
      }
      const optimizedFile = await optimizeProfileImage(req.files.image[0]);
      const uploadResult = await storageService.uploadFile(optimizedFile, "users");
      user.image = uploadResult.url;
    }

    // Background cover image
    if (req.files && req.files.coverImage && req.files.coverImage[0]) {
      const isNSFW = await ModerationService.moderateImage(req.files.coverImage[0].path);
      if (isNSFW) {
        cleanUploadedFiles();
        return res.status(200).json({ status: false, message: "Sensitive content detected in cover image. Please choose another image." });
      }
      if (user.coverImage) {
        await storageService.deleteFile(user.coverImage);
      }
      const optimizedFile = await optimizeProfileImage(req.files.coverImage[0]);
      const uploadResult = await storageService.uploadFile(optimizedFile, "users");
      user.coverImage = uploadResult.url;
    }

    user.name = req.body.name ? req.body.name : user.name;
    if (req.body.userName && req.body.userName.trim() !== user.userName) {
      const trimmedUsername = req.body.userName.trim().toLowerCase();
      const usernameRegex = /^[a-zA-Z0-9]+(_[a-zA-Z0-9]+)*$/;
      if (!usernameRegex.test(trimmedUsername)) {
        if (req.file) deleteFile(req.file);
        return res.status(200).json({ status: false, message: "Username can only contain letters, numbers, and underscores in the middle (e.g. user_name)." });
      }
      const exists = await User.findOne({ userName: trimmedUsername, _id: { $ne: user._id } });
      if (exists) {
        if (req.file) deleteFile(req.file);
        return res.status(200).json({ status: false, message: "Username is already taken." });
      }
      user.userName = trimmedUsername;
    }
    user.mobileNumber = req.body.mobileNumber ? req.body.mobileNumber : user.mobileNumber;
    user.gender = req.body.gender ? req.body.gender?.toLowerCase()?.trim() : user.gender;
    user.bio = req.body.bio ? req.body.bio : user.bio;
    user.countryFlagImage = req.body.countryFlagImage ? req.body.countryFlagImage : user.countryFlagImage;
    user.country = req.body.country ? req.body.country : user.country;

    // Social Links
    if (req.body.socialLinks) {
      const links = typeof req.body.socialLinks === 'string' ? JSON.parse(req.body.socialLinks) : req.body.socialLinks;
      user.socialLinks = {
        ...user.socialLinks.toObject(),
        ...links
      };
    }

    // Video quality preference
    if (req.body.force720pHD !== undefined) {
      user.force720pHD = req.body.force720pHD === true || req.body.force720pHD === 'true';
    }

    await user.save();

    return res.status(200).json({ status: true, message: "The user's profile has been modified.", user: user });
  } catch (error) {
    if (req.file) deleteFile(req.file);
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.getProfile = async (req, res) => {
  try {
    if (!req.query.userId && !req.query.userName) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    let query = {};
    if (req.query.userId) {
      query._id = req.query.userId;
    } else {
      const usernameParam = req.query.userName.trim();
      const withAt = usernameParam.startsWith('@') ? usernameParam : `@${usernameParam}`;
      const withoutAt = usernameParam.startsWith('@') ? usernameParam.substring(1) : usernameParam;
      query.$or = [
        { userName: { $regex: new RegExp(`^${withAt}$`, 'i') } },
        { userName: { $regex: new RegExp(`^${withoutAt}$`, 'i') } }
      ];
    }

    const user = await User.findOne(query).lean();
    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found!" });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    const base = (global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com";
    const shareLink = user.userName ? `${base}/@${user.userName}` : `${base}/u/${user._id}`;
    const qrCode = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(shareLink)}`;

    return res.status(200).json({
      status: true,
      message: "The user has retrieved their profile.",
      user: {
        ...user,
        shareLink: shareLink,
        qrCode: qrCode
      }
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.getUserProfile = async (req, res, next) => {
  try {
    if (!req.query.toUserId) {
      return res.status(200).json({ status: false, message: "toUserId is required." });
    }

    const userId_raw = req.query.userId;
    const userId = userId_raw && userId_raw.trim() !== "" ? new mongoose.Types.ObjectId(userId_raw) : null;
    const userIdOfPostOrVideo = new mongoose.Types.ObjectId(req.query.toUserId);

    const [user, isFollow, totalFollowers, totalFollowing, totalLikesOfVideoPost, video, post] = await Promise.all([
      User.findOne({ _id: userIdOfPostOrVideo }).lean(),
      userId ? FollowerFollowing.findOne({ fromUserId: userId, toUserId: userIdOfPostOrVideo }).lean() : null,
      FollowerFollowing.countDocuments({ toUserId: userIdOfPostOrVideo }),
      FollowerFollowing.countDocuments({ fromUserId: userIdOfPostOrVideo }),
      LikeHistoryOfPostOrVideo.countDocuments({ uploaderId: userIdOfPostOrVideo }),
      Video.find({ userId: userIdOfPostOrVideo }),
      Post.find({ userId: userIdOfPostOrVideo }),
    ]);

    const base = (global.settingJSON && global.settingJSON.deepLinkBaseUrl) || "https://pamtok.com";
    const shareLink = user.userName ? `${base}/@${user.userName}` : `${base}/u/${user._id}`;
    const qrCode = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(shareLink)}`;

    const userProfileData = {
      user: {
        name: user.name,
        userName: user.userName,
        gender: user.gender,
        bio: user.bio,
        image: user.image,
        coverImage: user.coverImage || "",
        countryFlagImage: user.countryFlagImage,
        country: user.country,
        isVerified: user.isVerified,
        isFollow: !!isFollow,
        isFake: user.isFake,
        totalViews: user.totalViews,
        adRevenue: user.adRevenue || 0,
        shareLink: shareLink,
        qrCode: qrCode,
        socialLinks: user.socialLinks || {}
      },
      totalFollowers,
      totalFollowing,
      totalLikesOfVideoPost,
      video,
      post,
    };

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    // --- ANALYTICS: Record Profile View ---
    if (userId && userId.toString() !== userIdOfPostOrVideo.toString()) {
      const viewer = await User.findById(userId);
      await ProfileView.create({
        userId: userId,
        profileId: userIdOfPostOrVideo,
        country: viewer ? viewer.country : "Unknown"
      });
    }


    return res.status(200).json({ status: true, message: "Retrieve the profile information.", userProfileData: userProfileData });

  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

exports.getUserCoin = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const user = await User.findOne({ _id: req.query.userId }).lean();
    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found!" });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    return res.status(200).json({ status: true, message: "The user has retrieved their profile.", userCoin: user.coin });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.receviedGiftByUser = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 10;
    const userId = new mongoose.Types.ObjectId(req.query.userId);

    const [user, history] = await Promise.all([
      User.findOne({ _id: userId }).lean(),
      History.aggregate([
        { $match: { $and: [{ otherUserId: userId }, { type: 1 }, { giftId: { $ne: null } }] } },
        {
          $lookup: {
            from: "gifts",
            localField: "giftId",
            foreignField: "_id",
            as: "gift",
          },
        },
        { $unwind: { path: "$gift", preserveNullAndEmptyArrays: false } },
        {
          $group: {
            _id: "$gift",
            total: { $sum: 1 },
            giftCoin: { $first: "$gift.coin" },
            giftImage: { $first: "$gift.image" },
            giftType: { $first: "$gift.type" },
          },
        },
        {
          $project: {
            _id: 0,
            total: 1,
            giftCoin: 1,
            giftImage: 1,
            giftType: 1,
          },
        },
        { $sort: { createdAt: -1 } },
        { $skip: (start - 1) * limit },
        { $limit: limit },
      ]),
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    return res.status(200).json({ status: true, message: "Retrieve all gifts that have been received.", data: history });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: "Internal server error" });
  }
};

exports.updatePassword = async (req, res) => {
  try {
    if (!req.query.userId || !req.body.oldPass || !req.body.newPass || !req.body.confirmPass) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const user = await User.findOne({ _id: req.query.userId });
    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by the admin." });
    }

    if (cryptr.decrypt(user.password) !== req.body.oldPass) {
      return res.status(200).json({ status: false, message: "Oops ! Password doesn't match." });
    }

    if (req.body.newPass !== req.body.confirmPass) {
      return res.status(200).json({ status: false, message: "Oops ! New Password and Confirm Password doesn't match." });
    } else {
      user.password = cryptr.encrypt(req.body.newPass);
      await user.save();
      return res.status(200).json({ status: true, message: "The user has successfully changed their password." });
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.setPassword = async (req, res) => {
  try {
    if (!req.query.email || !req.body.newPassword || !req.body.confirmPassword) {
      return res.status(200).json({ status: false, message: "Oops! Invalid details." });
    }

    const user = await User.findOne({ email: req.query.email });
    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found with that email." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    if (req.body.newPassword === req.body.confirmPassword) {
      user.password = cryptr.encrypt(req.body.newPassword);
      await user.save();
      user.password = cryptr.decrypt(user.password);
      return res.status(200).json({ status: true, message: "The user has successfully changed their password.", user: user });
    } else {
      return res.status(200).json({ status: false, message: "Password does not match." });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.deleteUserAccount = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required!" });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const user = await User.findById(userId);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found!" });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    res.status(200).json({ status: true, message: "User account has been deleted." });

    const [videosToDelete, postsToDelete, chatRequests, chats, verificationRequests, reports] = await Promise.all([
      Video.find({ userId: user._id }),
      Post.find({ userId: user._id }),
      ChatRequest.find({ senderUserId: user._id }),
      Chat.find({ senderUserId: user._id }),
      VerificationRequest.find({ userId: user._id }),
      Report.find({ $or: [{ userId: user._id }, { toUserId: user._id }] }),
    ]);

    if (user.image && !user.image.includes("male.png") && !user.image.includes("female.png")) {
      const image = user.image.split("storage");
      if (image[1]) {
        const imagePath = "storage" + image[1];
        if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
      }
    }

    for (const video of videosToDelete) {
      if (video.videoImage) await storageService.deleteFile(video.videoImage);
      if (video.videoUrl) await storageService.deleteFile(video.videoUrl);
      if (video.videoUrl720p) await storageService.deleteFile(video.videoUrl720p);
      if (video.videoUrlMedium) await storageService.deleteFile(video.videoUrlMedium);
      if (video.videoUrlLow) await storageService.deleteFile(video.videoUrlLow);

      await Promise.all([
        LikeHistoryOfPostOrVideo.deleteMany({ videoId: video._id }),
        PostOrVideoComment.deleteMany({ videoId: video._id }),
        LikeHistoryOfpostOrvideoComment.deleteMany({ videoId: video._id }),
        WatchHistory.deleteMany({ videoId: video._id }),
        HashTagUsageHistory.deleteMany({ videoId: video._id }),
        Notification.deleteMany({ $or: [{ otherUserId: video.userId }, { userId: video.userId }] }),
        Report.deleteMany({ videoId: video._id }),
        Video.deleteOne({ _id: video._id }),
      ]);
    }

    for (const post of postsToDelete) {
      if (post.mainPostImage) await storageService.deleteFile(post.mainPostImage);
      if (post.postImage && post.postImage.length > 0) {
        await Promise.all(post.postImage.map(img => storageService.deleteFile(img)));
      }

      await Promise.all([
        LikeHistoryOfPostOrVideo.deleteMany({ postId: post._id }),
        PostOrVideoComment.deleteMany({ postId: post._id }),
        LikeHistoryOfpostOrvideoComment.deleteMany({ postId: post._id }),
        HashTagUsageHistory.deleteMany({ postId: post._id }),
        Report.deleteMany({ postId: post._id }),
        Notification.deleteMany({ $or: [{ otherUserId: post.userId }, { userId: post.userId }] }),
        Post.deleteOne({ _id: post._id }),
      ]);
    }

    // Continue for chatRequests, chats, etc. with similar logic if needed, but for now focus on basic cleanup.
    await Promise.all([
      ChatRequestTopic.deleteMany({ $or: [{ senderUserId: user._id }, { receiverUserId: user._id }] }),
      ChatRequest.deleteMany({ senderUserId: user._id }),
      ChatTopic.deleteMany({ $or: [{ senderUserId: user._id }, { receiverUserId: user._id }] }),
      Chat.deleteMany({ senderUserId: user._id }),
      Complaint.deleteMany({ userId: user._id }),
      FollowerFollowing.deleteMany({ $or: [{ fromUserId: user._id }, { toUserId: user._id }] }),
      HashTagUsageHistory.deleteMany({ userId: user._id }),
      History.deleteMany({ $or: [{ userId: user._id }, { otherUserId: user._id }] }),
      LikeHistoryOfPostOrVideo.deleteMany({ userId: user._id }),
      LikeHistoryOfpostOrvideoComment.deleteMany({ userId: user._id }),
      Notification.deleteMany({ $or: [{ otherUserId: user._id }, { userId: user._id }] }),
      PostOrVideoComment.deleteMany({ userId: user._id }),
      Report.deleteMany({ $or: [{ userId: user._id }, { toUserId: user._id }] }),
      SearchHistory.deleteMany({ userId: user._id }),
      SongFavorite.deleteMany({ userId: user._id }),
      VerificationRequest.deleteMany({ userId: user._id }),
      WatchHistory.deleteMany({ userId: user._id }),
      WithdrawRequest.deleteMany({ userId: user._id }),
      LiveHistory.deleteMany({ userId: user._id }),
      User.deleteOne({ _id: user._id }),
    ]);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.getStreamKey = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required!" });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const user = await User.findById(userId);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found!" });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    const rtmpUrl = "rtmp://YOUR_SERVER_IP_OR_DOMAIN:1935/live";

    return res.status(200).json({
      status: true,
      message: "Stream key retrieved successfully.",
      streamKey: user.streamKey || "",
      rtmpUrl: rtmpUrl
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.generateStreamKey = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required!" });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const user = await User.findById(userId);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found!" });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "You are blocked by the admin." });
    }

    if (user.isLive && user.liveHistoryId) {
      const liveHistory = await LiveHistory.findById(user.liveHistoryId);
      if (liveHistory && liveHistory.isSaved) {
        if (user.streamKey) {
          return res.status(200).json({
            status: true,
            message: "Resumed saved live stream.",
            streamKey: user.streamKey
          });
        }
      }
    }

    const { v4: uuidv4 } = require("uuid");
    const streamKey = uuidv4();
    user.streamKey = streamKey;
    await user.save();

    return res.status(200).json({
      status: true,
      message: "Stream key generated successfully.",
      streamKey: streamKey
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.saveLive = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required!" });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const user = await User.findById(userId);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found!" });
    }

    if (!user.isLive || !user.liveHistoryId) {
      return res.status(200).json({ status: false, message: "User is not currently live." });
    }

    const liveHistory = await LiveHistory.findById(user.liveHistoryId);
    if (!liveHistory) {
      return res.status(200).json({ status: false, message: "Live history not found." });
    }

    liveHistory.isSaved = true;
    await liveHistory.save();

    if (global.io) {
      global.io.emit("liveUserUpdated", { userId: user._id, isLive: true, isSaved: true });
    }

    return res.status(200).json({
      status: true,
      message: "Live stream saved successfully.",
    });

  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

exports.deleteSavedLive = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required!" });
    }

    const userId = new mongoose.Types.ObjectId(req.query.userId);
    const user = await User.findById(userId);

    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found!" });
    }

    if (!user.isLive || !user.liveHistoryId) {
      return res.status(200).json({ status: false, message: "User is not currently live." });
    }

    const liveHistory = await LiveHistory.findById(user.liveHistoryId);
    if (!liveHistory) {
      return res.status(200).json({ status: false, message: "Live history not found." });
    }

    const moment = require("moment");
    liveHistory.endTime = moment().format("HH:mm:ss");

    var date1 = moment(liveHistory.startTime, "HH:mm:ss");
    var date2 = moment(liveHistory.endTime, "HH:mm:ss");
    var timeDifference = date2.diff(date1);
    var duration = moment.duration(timeDifference);
    var durationTime = moment.utc(duration.asMilliseconds()).format("HH:mm:ss");

    liveHistory.duration = durationTime;
    liveHistory.isSaved = false;

    // Optional fields when deleting live
    await Promise.all([
      liveHistory.save(),
      User.findOneAndUpdate(
        { _id: user._id },
        {
          $set: { isLive: false, liveHistoryId: null },
          $inc: {
            totalLiveViews: liveHistory.totalUser || 0,
            totalLiveHearts: liveHistory.totalHearts || 0,
            totalLiveComments: liveHistory.totalLiveChat || 0
          }
        },
        { new: true }
      ),
      LiveUser.deleteOne({ userId: user._id }),
      LiveView.deleteMany({ liveHistoryId: liveHistory._id })
    ]);

    if (global.io) {
      global.io.emit("liveUserUpdated", { userId: user._id, isLive: false, isSaved: false });
      global.io.in(liveHistory._id.toString()).emit("endLive", { liveHistoryId: liveHistory._id });
      global.io.socketsLeave(liveHistory._id.toString());
    }

    return res.status(200).json({
      status: true,
      message: "Saved live stream deleted successfully.",
    });

  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// update chat monetization settings (unlock price and message limit)
exports.updateChatSettings = async (req, res) => {
  try {
    if (!req.query.userId) {
      return res.status(200).json({ status: false, message: "userId must be required." });
    }

    const user = await User.findById(req.query.userId);
    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    if (req.body.chatUnlockPrice !== undefined) {
      user.chatUnlockPrice = Number(req.body.chatUnlockPrice);
    }
    if (req.body.chatMessageLimit !== undefined) {
      user.chatMessageLimit = Number(req.body.chatMessageLimit);
    }

    await user.save();

    return res.status(200).json({
      status: true,
      message: "Chat settings updated successfully.",
      user: {
        chatUnlockPrice: user.chatUnlockPrice,
        chatMessageLimit: user.chatMessageLimit,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};
exports.getRecommendationList = async (req, res) => {
  try {
    const userId_raw = req.query.userId;
    const userId = userId_raw && userId_raw.trim() !== "" ? new mongoose.Types.ObjectId(userId_raw) : null;
    const page = req.query.page ? parseInt(req.query.page) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 10;
    const lat = req.query.lat;
    const long = req.query.long;

    if (!userId) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }

    const followingList = await FollowerFollowing.find({ fromUserId: userId }).distinct("toUserId");

    const coords = (lat && long) ? { lat, long } : null;

    const data = await RecommendationService.getPaginatedRecommendations(
      userId.toString(),
      followingList,
      page,
      limit,
      coords
    );

    return res.status(200).json({
      status: true,
      message: "Recommendations retrieved successfully.",
      ...data
    });
  } catch (error) {
    console.error("Error in getRecommendationList:", error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// ─── Feed Preference ──────────────────────────────────────────────────────────

/**
 * GET /client/user/feedPreference?userId=...
 * Returns the user's current preferred landing page and accumulated time data.
 * Response: { preference: "reels"|"home", reelsSeconds, homeSeconds }
 */
exports.getFeedPreference = async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) return res.status(200).json({ status: false, message: "userId is required." });

    const user = await User.findById(userId).lean();
    if (!user) return res.status(200).json({ status: false, message: "User not found." });

    const reelsSeconds = user.feedTimeReels || 0;
    const homeSeconds = user.feedTimeHome || 0;

    // Auto-derive preference from time spent (server is the authority)
    const autoPreference = reelsSeconds >= homeSeconds ? "reels" : "home";
    const preference = user.feedPreference || autoPreference;

    return res.status(200).json({
      status: true,
      preference,
      reelsSeconds,
      homeSeconds,
    });
  } catch (error) {
    console.error("getFeedPreference error:", error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

/**
 * POST /client/user/feedPreference
 * Body: { userId, preference?, reelsSeconds?, homeSeconds? }
 * - preference: explicit override ("reels" | "home"), optional
 * - reelsSeconds / homeSeconds: additional seconds to ADD to the running total
 * Returns updated { preference, reelsSeconds, homeSeconds }
 */
exports.updateFeedPreference = async (req, res) => {
  try {
    const { userId, preference, reelsSeconds = 0, homeSeconds = 0 } = req.body;
    if (!userId) return res.status(200).json({ status: false, message: "userId is required." });

    const user = await User.findById(userId);
    if (!user) return res.status(200).json({ status: false, message: "User not found." });

    // Accumulate time
    user.feedTimeReels = (user.feedTimeReels || 0) + Number(reelsSeconds);
    user.feedTimeHome = (user.feedTimeHome || 0) + Number(homeSeconds);

    // Explicit preference override wins; otherwise auto-compute from time
    if (preference && ["reels", "home"].includes(preference)) {
      user.feedPreference = preference;
    } else {
      user.feedPreference = user.feedTimeReels >= user.feedTimeHome ? "reels" : "home";
    }

    await user.save();

    return res.status(200).json({
      status: true,
      preference: user.feedPreference,
      reelsSeconds: user.feedTimeReels,
      homeSeconds: user.feedTimeHome,
    });
  } catch (error) {
    console.error("updateFeedPreference error:", error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

exports.checkUsername = async (req, res) => {
  try {
    const { username, userId } = req.query;
    if (!username) {
      return res.status(200).json({ status: false, message: "Username is required." });
    }

    const trimmedUsername = username.trim().toLowerCase();
    
    // Regexp: only alphanumeric and underscores in the middle (no start/end underscores, no special characters, no consecutive underscores)
    const usernameRegex = /^[a-zA-Z0-9]+(_[a-zA-Z0-9]+)*$/;
    if (!usernameRegex.test(trimmedUsername)) {
      return res.status(200).json({ status: false, message: "Username can only contain letters, numbers, and underscores in the middle (e.g. user_name)." });
    }

    const query = { userName: trimmedUsername };
    if (userId) {
      query._id = { $ne: new mongoose.Types.ObjectId(userId) };
    }

    const exists = await User.findOne(query);
    if (exists) {
      return res.status(200).json({ status: false, message: "Username is already taken." });
    } else {
      return res.status(200).json({ status: true, message: "Username is available." });
    }
  } catch (error) {
    console.error("checkUsername Error:", error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

