"use strict";

const { generateRtcToken } = require("./util/agoraHelper");
const { RtcRole } = require("agora-access-token");
const User = require("./models/user.model");
const Video = require("./models/video.model");
const LiveHistory = require("./models/liveHistory.model");
const LiveUser = require("./models/liveUser.model");
const { sendNotification } = require("./util/notificationHelper");

/**
 * Modular Socket Handler for Live Streaming & Real-Time Live Battles
 * Lazy loaded on demand to preserve low memory footprint.
 * 
 * @param {import('socket.io').Server} io 
 */
module.exports = function initLiveStreamSocket(io) {
  console.log("[LiveStreamSocket] Modular Live Stream Socket Handler Initialized.");

  io.on("connection", (socket) => {
    // ------------------------------------------------------------------------
    // JOIN LIVE ROOM (Spectators / Host)
    // ------------------------------------------------------------------------
    socket.on("joinLiveStream", async (data) => {
      try {
        const parsed = typeof data === "string" ? JSON.parse(data) : data;
        const { liveHistoryId, userId, isHost } = parsed;

        if (!liveHistoryId) return;
        const roomName = `liveStream:${liveHistoryId}`;
        socket.join(roomName);
        socket.liveHistoryId = liveHistoryId;
        socket.userId = userId;

        // Increment viewer count
        const liveUser = await LiveUser.findOneAndUpdate(
          { liveHistoryId },
          { $inc: { view: 1 } },
          { new: true }
        );

        io.in(roomName).emit("liveViewerCountUpdate", {
          liveHistoryId,
          viewers: liveUser ? liveUser.view : 1,
        });

        console.log(`[Socket Live] User ${userId} joined room ${roomName}`);
      } catch (err) {
        console.error("[Socket Live] Error in joinLiveStream:", err.message);
      }
    });

    // ------------------------------------------------------------------------
    // LEAVE LIVE ROOM
    // ------------------------------------------------------------------------
    socket.on("leaveLiveStream", async (data) => {
      try {
        const parsed = typeof data === "string" ? JSON.parse(data) : data;
        const { liveHistoryId, userId } = parsed;

        if (!liveHistoryId) return;
        const roomName = `liveStream:${liveHistoryId}`;
        socket.leave(roomName);

        const liveUser = await LiveUser.findOneAndUpdate(
          { liveHistoryId },
          { $inc: { view: -1 } },
          { new: true }
        );

        io.in(roomName).emit("liveViewerCountUpdate", {
          liveHistoryId,
          viewers: liveUser ? Math.max(0, liveUser.view) : 0,
        });
      } catch (err) {
        console.error("[Socket Live] Error in leaveLiveStream:", err.message);
      }
    });

    // ------------------------------------------------------------------------
    // LIVE CHAT MESSAGE
    // ------------------------------------------------------------------------
    socket.on("sendLiveChatMessage", async (data) => {
      try {
        const parsed = typeof data === "string" ? JSON.parse(data) : data;
        const { liveHistoryId, userId, message, name, image } = parsed;

        if (!liveHistoryId || !message) return;
        const roomName = `liveStream:${liveHistoryId}`;

        await LiveHistory.findByIdAndUpdate(liveHistoryId, { $inc: { totalLiveChat: 1 } });

        io.in(roomName).emit("newLiveChatMessage", {
          liveHistoryId,
          userId,
          name,
          image,
          message,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        console.error("[Socket Live] Error in sendLiveChatMessage:", err.message);
      }
    });

    // ------------------------------------------------------------------------
    // LIVE STREAM GIFT & PK BATTLE SCORE SYNC
    // ------------------------------------------------------------------------
    socket.on("sendLiveStreamGift", async (data) => {
      try {
        const parsed = typeof data === "string" ? JSON.parse(data) : data;
        const { battleId, liveHistoryId, senderId, recipientId, giftId, giftPoints } = parsed;

        const points = Number(giftPoints) || 10;
        const roomName = liveHistoryId ? `liveStream:${liveHistoryId}` : (battleId ? `battleRoom:${battleId}` : null);

        if (!roomName) return;

        // If this is a Live Battle
        if (battleId) {
          const video = await Video.findById(battleId);
          if (video && video.battleStatus === "active") {
            let isCreatorTarget = String(recipientId) === String(video.userId);
            let addedScore = points;

            // Check power-up double damage
            if (video.doubleDamageEndTime && new Date() < video.doubleDamageEndTime) {
              if (String(video.doubleDamageUserId) === String(senderId)) {
                addedScore *= 2;
              }
            }

            if (isCreatorTarget) {
              video.creatorVotes += addedScore;
            } else {
              video.challengerVotes += addedScore;
            }

            await video.save();

            const battleRoom = `battleRoom:${battleId}`;
            io.in(battleRoom).emit("liveBattleScoreUpdate", {
              battleId,
              creatorVotes: video.creatorVotes,
              challengerVotes: video.challengerVotes,
              senderId,
              recipientId,
              pointsAdded: addedScore,
            });
          }
        } else if (liveHistoryId) {
          await LiveHistory.findByIdAndUpdate(liveHistoryId, { $inc: { totalGift: points } });
          io.in(roomName).emit("newLiveStreamGift", {
            liveHistoryId,
            senderId,
            giftId,
            giftPoints: points,
          });
        }
      } catch (err) {
        console.error("[Socket Live] Error in sendLiveStreamGift:", err.message);
      }
    });

    // ------------------------------------------------------------------------
    // AGORA LIVE REEL BATTLE ROOM SYNC
    // ------------------------------------------------------------------------
    socket.on("joinLiveBattleRoom", (data) => {
      try {
        const parsed = typeof data === "string" ? JSON.parse(data) : data;
        const { battleId } = parsed;
        if (battleId) {
          const roomName = `battleRoom:${battleId}`;
          socket.join(roomName);
          console.log(`[Socket Live Battle] Joined battle room: ${roomName}`);
        }
      } catch (err) {
        console.error("[Socket Live Battle] Error joining room:", err.message);
      }
    });
  });
};
