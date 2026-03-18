const NodeMediaServer = require('node-media-server');
const User = require('./models/user.model');
const LiveHistory = require('./models/liveHistory.model');
const LiveUser = require('./models/liveUser.model');
const LiveView = require('./models/liveView.model');
const FollowerFollowing = require('./models/followerFollowing.model');
const admin = require('./util/privateKey');
const moment = require('moment');

const config = {
    rtmp: {
        port: 1935,
        chunk_size: 60000,
        gop_cache: true,
        ping: 30,
        ping_timeout: 60
    },
    http: {
        port: 8000,
        allow_origin: '*'
    }
};

const nms = new NodeMediaServer(config);

nms.on('prePublish', async (id, StreamPath, args) => {
    console.log('[NodeEvent on prePublish]', `id=${id} StreamPath=${StreamPath} args=${JSON.stringify(args)}`);

    // StreamPath is usually /live/STREAM_KEY
    const parts = StreamPath.split('/');
    const streamKey = parts[parts.length - 1];

    try {
        const user = await User.findOne({ streamKey: streamKey });
        if (!user || user.isBlock) {
            console.log(`[RTMP] Stream rejected: Invalid stream key or blocked user`);
            let session = nms.getSession(id);
            session.reject();
            return;
        }

        console.log(`[RTMP] Stream accepted for user: ${user.name}`);

        // Remove if already a live user from a previous unclean exit
        await LiveUser.deleteOne({ userId: user._id });

        let liveHistory;

        if (user.isLive && user.liveHistoryId) {
            liveHistory = await LiveHistory.findById(user.liveHistoryId);
            if (liveHistory && liveHistory.isSaved) {
                console.log(`[RTMP] Resuming saved live stream for user: ${user.name}`);
                // Don't create a new history, just resume
            } else {
                liveHistory = new LiveHistory();
                liveHistory.userId = user._id;
                liveHistory.startTime = moment().format("HH:mm:ss");
            }
        } else {
            // Set user as live
            liveHistory = new LiveHistory();
            liveHistory.userId = user._id;
            liveHistory.startTime = moment().format("HH:mm:ss");
        }

        user.isLive = true;
        user.liveHistoryId = liveHistory._id;

        const liveUser = new LiveUser();
        liveUser.userId = user._id;
        liveUser.name = user.name;
        liveUser.userName = user.userName;
        liveUser.isFake = user.isFake;
        liveUser.image = user.image;
        liveUser.liveHistoryId = liveHistory._id;

        await Promise.all([liveHistory.save(), user.save(), liveUser.save()]);

        // Emit liveRoomConnect for socket updates
        if (global.io) {
            global.io.emit("liveUserUpdated", { userId: user._id, isLive: true, liveHistoryId: liveHistory._id });
        }

        // Try to notify followers
        const followerIds = await FollowerFollowing.find({ toUserId: user._id }).distinct("fromUserId");
        const tokens = await User.find({
            _id: { $in: followerIds },
            isBlock: false,
            isLive: false,
            fcmToken: { $ne: null, $ne: "" },
        }).distinct("fcmToken");

        if (tokens.length !== 0) {
            const firebaseAdmin = await admin();
            if (firebaseAdmin) {
                const payload = {
                    tokens: tokens,
                    notification: {
                        title: `${user.name} is live now! 🚀✨`,
                        body: "📺 Tap to join the live stream and catch the action! 👉🎥👀",
                        image: user.image || "",
                    },
                    data: { type: "LIVE" },
                };

                firebaseAdmin.messaging().sendEachForMulticast(payload).catch(console.error);
            }
        }

    } catch (err) {
        console.error(`[RTMP] Error during prePublish:`, err);
        let session = nms.getSession(id);
        session.reject();
    }
});

nms.on('donePublish', async (id, StreamPath, args) => {
    console.log('[NodeEvent on donePublish]', `id=${id} StreamPath=${StreamPath} args=${JSON.stringify(args)}`);

    const parts = StreamPath.split('/');
    const streamKey = parts[parts.length - 1];

    try {
        const user = await User.findOne({ streamKey: streamKey });
        if (!user) return;

        if (user.isLive && user.liveHistoryId) {
            const liveHistory = await LiveHistory.findById(user.liveHistoryId);
            if (liveHistory && liveHistory.isSaved) {
                console.log(`[RTMP] Live stream is saved for user: ${user.name}, bypassing live termination logic.`);
                // We do NOT modify isLive, liveHistoryId or reset live stats.
                // We just let the RTMP connection drop. The liveUser record remains so
                // viewers can still sit in the "room" if they want, or we can choose to delete it.
                // Standard behavior for "saved" live is usually keeping the room open.

                // Still might want to emit a temporary offline event if desired,
                // but for now, we just skip termination.
                return;
            }

            if (liveHistory) {
                liveHistory.endTime = moment().format("HH:mm:ss");

                var date1 = moment(liveHistory.startTime, "HH:mm:ss");
                var date2 = moment(liveHistory.endTime, "HH:mm:ss");
                var timeDifference = date2.diff(date1);
                var duration = moment.duration(timeDifference);
                var durationTime = moment.utc(duration.asMilliseconds()).format("HH:mm:ss");

                liveHistory.duration = durationTime;
                await liveHistory.save();
            }

            user.isLive = false;
            user.liveHistoryId = null;
            await user.save();

            await LiveUser.deleteOne({ userId: user._id });
            if (liveHistory) {
                await LiveView.deleteMany({ liveHistoryId: liveHistory._id });
            }

            if (global.io) {
                global.io.emit("liveUserUpdated", { userId: user._id, isLive: false });
                if (liveHistory) {
                    global.io.in(liveHistory._id.toString()).emit("endLive", { liveHistoryId: liveHistory._id });
                    global.io.socketsLeave(liveHistory._id.toString());
                }
            }
        }

    } catch (err) {
        console.error(`[RTMP] Error during donePublish:`, err);
    }
});

module.exports = nms;
