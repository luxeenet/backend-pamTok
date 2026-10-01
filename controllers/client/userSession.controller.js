const UserSession = require("../../models/userSession.model");
const User = require("../../models/user.model");
const dayjs = require("dayjs");

exports.startSession = async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ status: false, message: "userId is required" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ status: false, message: "User not found" });
    }

    // Set online status
    user.isOnline = true;
    user.lastActiveTime = new Date();
    await user.save();

    const todayStr = dayjs().format("YYYY-MM-DD");
    const newSession = new UserSession({
      userId,
      startTime: new Date(),
      dateString: todayStr,
    });

    await newSession.save();

    return res.status(200).json({
      status: true,
      message: "Session started successfully",
      sessionId: newSession._id,
    });
  } catch (error) {
    console.error("Error in startSession: ", error);
    return res.status(500).json({ status: false, message: "Internal server error" });
  }
};

exports.endSession = async (req, res) => {
  try {
    const { sessionId, userId } = req.body;
    if (!sessionId) {
      return res.status(400).json({ status: false, message: "sessionId is required" });
    }

    const session = await UserSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ status: false, message: "Session not found" });
    }

    const endTime = new Date();
    const duration = Math.round((endTime.getTime() - session.startTime.getTime()) / 1000); // duration in seconds

    session.endTime = endTime;
    session.duration = duration > 0 ? duration : 0;
    await session.save();

    // Mark user offline
    if (userId) {
      await User.findByIdAndUpdate(userId, { isOnline: false, lastActiveTime: endTime });
    }

    return res.status(200).json({
      status: true,
      message: "Session ended successfully",
      duration: session.duration,
    });
  } catch (error) {
    console.error("Error in endSession: ", error);
    return res.status(500).json({ status: false, message: "Internal server error" });
  }
};
