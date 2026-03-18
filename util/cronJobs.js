const cron = require("node-cron");
const Video = require("../models/video.model");
const User = require("../models/user.model");
const { sendNotification } = require("./notificationHelper");

// Runs every minute
const startCronJobs = () => {
    cron.schedule("* * * * *", async () => {
        try {
            // Find active battles where time is up
            const expiredBattles = await Video.find({
                isReelBattle: true,
                battleStatus: "active",
                battleEndTime: { $lte: new Date() }
            });

            if (expiredBattles.length === 0) return;

            console.log(`[Reel Battle Cron] Found ${expiredBattles.length} expired battles to process.`);

            for (const battle of expiredBattles) {
                // Determine winner
                const creatorWins = battle.creatorVotes >= battle.challengerVotes;
                const winnerId = creatorWins ? battle.userId : battle.challengerId;

                // Update Battle Status
                battle.battleStatus = "ended";
                await battle.save();

                // Increment battlesWon for winner
                await User.findByIdAndUpdate(winnerId, { $inc: { battlesWon: 1 } });

                // Notify Winner
                const winnerUser = await User.findById(winnerId);
                if (winnerUser && winnerUser.fcmToken) {
                    sendNotification({
                        userId: winnerUser._id,
                        title: "You Won the Reel Battle! 🏆",
                        body: `Congratulations! You won the battle with ${Math.max(battle.creatorVotes, battle.challengerVotes)} votes.`,
                        type: "REEL_BATTLE",
                        contentId: battle._id.toString(),
                        ownerId: battle.userId,
                        fcmToken: winnerUser.fcmToken,
                    });
                }

                // Notify Loser
                const loserId = creatorWins ? battle.challengerId : battle.userId;
                const loserUser = await User.findById(loserId);
                if (loserUser && loserUser.fcmToken) {
                    sendNotification({
                        userId: loserUser._id,
                        title: "Reel Battle Ended 🏁",
                        body: `The battle has ended. ${winnerUser.name} won! Better luck next time.`,
                        type: "REEL_BATTLE",
                        contentId: battle._id.toString(),
                        ownerId: battle.userId,
                        fcmToken: loserUser.fcmToken,
                    });
                }

                // Global event for frontend to refresh status if they are actively watching
                if (global.io) {
                    global.io.emit("battle:ended", {
                        videoId: battle._id.toString(),
                        winnerId: winnerId.toString()
                    });
                }
            }
        } catch (error) {
            console.error("[Reel Battle Cron Error]: ", error);
        }
    });
};

module.exports = startCronJobs;
