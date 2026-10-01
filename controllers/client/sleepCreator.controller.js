const SleepCreator = require("../../models/sleepCreator.model");
const User = require("../../models/user.model");
const mongoose = require("mongoose");

// Toggle sleep status for a creator
exports.toggleSleepCreator = async (req, res) => {
  try {
    const userId_raw = req.query.userId || req.body.userId;
    const creatorId_raw = req.query.creatorId || req.body.creatorId;

    if (!userId_raw || !creatorId_raw) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    if (!mongoose.Types.ObjectId.isValid(userId_raw) || !mongoose.Types.ObjectId.isValid(creatorId_raw)) {
      return res.status(200).json({ status: false, message: "Invalid user or creator ID." });
    }

    const userId = new mongoose.Types.ObjectId(userId_raw);
    const creatorId = new mongoose.Types.ObjectId(creatorId_raw);

    if (userId.equals(creatorId)) {
      return res.status(200).json({ status: false, message: "You cannot sleep your own profile." });
    }

    const [user, creator] = await Promise.all([
      User.findById(userId),
      User.findById(creatorId)
    ]);

    if (!user) {
      return res.status(200).json({ status: false, message: "User not found." });
    }
    if (!creator) {
      return res.status(200).json({ status: false, message: "Creator not found." });
    }

    const existingSleep = await SleepCreator.findOne({ userId, creatorId });

    if (existingSleep) {
      await SleepCreator.deleteOne({ _id: existingSleep._id });
      return res.status(200).json({
        status: true,
        message: "Creator has been woken up.",
        isSlept: false
      });
    } else {
      const newSleep = new SleepCreator({ userId, creatorId });
      await newSleep.save();
      return res.status(200).json({
        status: true,
        message: "Creator has been put to sleep.",
        isSlept: true
      });
    }
  } catch (error) {
    console.error("Error in toggleSleepCreator:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// Get list of slept creators for a user
exports.getSleptCreators = async (req, res) => {
  try {
    const userId_raw = req.query.userId;
    if (!userId_raw) {
      return res.status(200).json({ status: false, message: "userId is required." });
    }

    if (!mongoose.Types.ObjectId.isValid(userId_raw)) {
      return res.status(200).json({ status: false, message: "Invalid userId." });
    }

    const userId = new mongoose.Types.ObjectId(userId_raw);

    const sleptCreators = await SleepCreator.find({ userId })
      .populate("creatorId", "name userName image isVerified followers")
      .lean();

    const formattedCreators = sleptCreators
      .filter(sc => sc.creatorId) // filter out deleted users
      .map(sc => ({
        _id: sc.creatorId._id,
        name: sc.creatorId.name,
        userName: sc.creatorId.userName,
        image: sc.creatorId.image,
        isVerified: sc.creatorId.isVerified,
        followers: sc.creatorId.followers,
        sleptAt: sc.createdAt
      }));

    return res.status(200).json({
      status: true,
      message: "Slept creators list retrieved successfully.",
      sleptCreators: formattedCreators
    });
  } catch (error) {
    console.error("Error in getSleptCreators:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
