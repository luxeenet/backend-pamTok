const LiveUser = require("../../models/liveUser.model");
const LiveHistory = require("../../models/liveHistory.model");
const LiveView = require("../../models/liveView.model");
const User = require("../../models/user.model");
const { sendNotification } = require("../../util/notificationHelper");
const mongoose = require("mongoose");
const moment = require("moment");

// Get all active live streams
exports.getLiveUsers = async (req, res) => {
    try {
        const start = req.query.start ? parseInt(req.query.start) : 1;
        const limit = req.query.limit ? parseInt(req.query.limit) : 20;

        const [totalLiveUsers, liveUsers] = await Promise.all([
            LiveUser.countDocuments(),
            LiveUser.aggregate([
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
                        preserveNullAndEmptyArrays: false, // Only show real users if fake data off, but LiveUser model usually has what we need
                    },
                },
                {
                    $project: {
                        _id: 1,
                        name: 1,
                        userName: 1,
                        image: 1,
                        view: 1,
                        videoUrl: 1,
                        liveType: 1,
                        maxSpeakers: 1,
                        liveHistoryId: 1,
                        userId: 1,
                        createdAt: 1,
                        isFake: 1,
                        user: {
                            _id: "$user._id",
                            name: "$user.name",
                            userName: "$user.userName",
                            image: "$user.image",
                            isVerified: "$user.isVerified",
                            fcmToken: "$user.fcmToken",
                        }
                    },
                },
                { $sort: { createdAt: -1 } },
                { $skip: (start - 1) * limit },
                { $limit: limit },
            ]),
        ]);

        return res.status(200).json({
            status: true,
            message: "Retrieve active live users successfully.",
            total: totalLiveUsers,
            data: liveUsers,
        });
    } catch (error) {
        console.error("Error in getLiveUsers:", error);
        return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
    }
};

// End a live stream by Admin
exports.deleteLiveUser = async (req, res) => {
    try {
        const liveHistoryId = req.query.liveHistoryId || req.body.liveHistoryId;
        const reason = req.body.reason || req.query.reason;

        if (!liveHistoryId) {
            return res.status(200).json({ status: false, message: "liveHistoryId is required." });
        }

        if (!reason) {
            return res.status(200).json({ status: false, message: "Reason for ending live stream is required." });
        }

        const liveUser = await LiveUser.findOne({ liveHistoryId: new mongoose.Types.ObjectId(liveHistoryId) });

        if (!liveUser) {
            return res.status(200).json({ status: false, message: "Live stream not found or already ended." });
        }

        const userId = liveUser.userId;

        const [user, liveHistory] = await Promise.all([
            User.findById(userId),
            LiveHistory.findById(liveHistoryId)
        ]);

        if (user && user.isLive) {
            if (liveHistory) {
                liveHistory.endTime = moment().format("HH:mm:ss");

                const date1 = moment(liveHistory.startTime, "HH:mm:ss");
                const date2 = moment(liveHistory.endTime, "HH:mm:ss");
                const timeDifference = date2.diff(date1);
                const duration = moment.duration(timeDifference);
                const durationTime = moment.utc(duration.asMilliseconds()).format("HH:mm:ss");

                liveHistory.duration = durationTime;
                await liveHistory.save();
            }

            await User.findOneAndUpdate(
                { _id: userId },
                {
                    $set: { isLive: false, liveHistoryId: null },
                    $inc: {
                        totalLiveViews: liveHistory ? (liveHistory.totalUser || 0) : 0,
                        totalLiveHearts: liveHistory ? (liveHistory.totalHearts || 0) : 0,
                        totalLiveComments: liveHistory ? (liveHistory.totalLiveChat || 0) : 0
                    }
                }
            );

            // Delete active live data
            await Promise.all([
                LiveUser.deleteOne({ _id: liveUser._id }),
                LiveView.deleteMany({ liveHistoryId: liveHistoryId })
            ]);

            // 1. Emit Socket Event to end live on client side
            if (global.io) {
                console.log(`[Admin] Emitting endLive to room ${liveHistoryId} with reason: ${reason}`);
                global.io.in(liveHistoryId.toString()).emit("endLive", {
                    liveHistoryId: liveHistoryId.toString(),
                    reason: reason,
                    byAdmin: true
                });

                // Force viewers and host to leave the room socket-wise
                const sockets = await global.io.in(liveHistoryId.toString()).fetchSockets();
                if (sockets && sockets.length > 0) {
                    global.io.socketsLeave(liveHistoryId.toString());
                }
            }

            // 2. Send Push Notification to Host
            if (user.fcmToken && user.fcmToken !== "") {
                sendNotification({
                    userId: user._id,
                    title: "Live Stream Ended by Admin ⚠️",
                    body: `Your live stream was ended because: ${reason}`,
                    type: "LIVE_ENDED_ADMIN",
                    contentId: liveHistoryId,
                    fcmToken: user.fcmToken,
                }).catch(err => console.error("Error sending notification in deleteLiveUser:", err));
            }

            return res.status(200).json({
                status: true,
                message: "Live stream ended successfully by Admin.",
            });
        } else {
            // Fallback cleaning if user is not marked live but LiveUser exists
            await Promise.all([
                LiveUser.deleteOne({ _id: liveUser._id }),
                LiveView.deleteMany({ liveHistoryId: liveHistoryId })
            ]);
            return res.status(200).json({ status: true, message: "Live stream trace cleaned up." });
        }

    } catch (error) {
        console.error("Error in deleteLiveUser:", error);
        return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
    }
};
