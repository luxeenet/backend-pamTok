const cron = require("node-cron");
const Video = require("../models/video.model");
const User = require("../models/user.model");
const History = require("../models/history.model");
const { HISTORY_TYPE } = require("../types/constant");
const { sendNotification } = require("./notificationHelper");
const { generateHistoryUniqueId } = require("./generateHistoryUniqueId");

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

                // Increment battlesWon / XP for winner and transfer wager coins
                const coinReward = (battle.wagerCoins || 0) * 2;
                const loserId = creatorWins ? battle.challengerId : battle.userId;

                const winnerDoc = await User.findByIdAndUpdate(
                    winnerId,
                    { $inc: { battlesWon: 1, battleXp: 100, ...(coinReward > 0 ? { coin: coinReward } : {}) } },
                    { new: true }
                );
                if (winnerDoc) {
                    const newLevel = Math.floor((winnerDoc.battleXp || 0) / 250) + 1;
                    if (newLevel !== winnerDoc.battleLevel) {
                        winnerDoc.battleLevel = newLevel;
                        await winnerDoc.save();
                    }
                }

                if (loserId) {
                    const loserDoc = await User.findByIdAndUpdate(
                        loserId,
                        { $inc: { battlesLost: 1, battleXp: 35 } },
                        { new: true }
                    );
                    if (loserDoc) {
                        const newLevel = Math.floor((loserDoc.battleXp || 0) / 250) + 1;
                        if (newLevel !== loserDoc.battleLevel) {
                            loserDoc.battleLevel = newLevel;
                            await loserDoc.save();
                        }
                    }
                }

                if (coinReward > 0) {
                    await History.create({
                        userId: winnerId,
                        coin: coinReward,
                        type: HISTORY_TYPE.REEL_BATTLE_WIN,
                        uniqueId: generateHistoryUniqueId(),
                        videoId: battle._id,
                        date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
                        reason: "Won Reel Battle"
                    });
                }

                // Notify Winner
                const winnerUser = winnerDoc || await User.findById(winnerId);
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
                const loserUser = loserId ? await User.findById(loserId) : null;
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

    // Run every 30 minutes to sweep and predict user active times
    cron.schedule("*/30 * * * *", async () => {
        try {
            console.log("[Cron] Running intelligent notification active time sweep...");
            const { runIntelligentNotificationSweep } = require("../services/intelligentNotification.service");
            await runIntelligentNotificationSweep();
        } catch (error) {
            console.error("[Intelligent Notification Cron Error]: ", error);
        }
    });

    // Run database backup check every hour
    cron.schedule("0 * * * *", async () => {
        try {
            console.log("[Backup Cron] Running smart database backup check...");
            const backupService = require("../services/backup.service");
            await backupService.runBackup();
        } catch (error) {
            console.error("[Backup Cron Error]:", error);
        }
    });
};

module.exports = startCronJobs;
