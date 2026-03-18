const mongoose = require("mongoose");
const Gift = require("./models/gift.model");
const User = require("./models/user.model");
const Video = require("./models/video.model");
const LiveVideo = require("./models/livevideo.model");
const notificationHelper = require("./util/notificationHelper");

async function verifyGiftNotifications() {
    console.log("--- Verifying Dual Gift Notifications ---");

    const sentNotifications = [];
    notificationHelper.sendNotification = (options) => {
        sentNotifications.push(options);
        console.log(`[MOCK] Sent notification to: ${options.userId} (${options.fcmToken}) | Title: ${options.title} | Body: ${options.body}`);
        return Promise.resolve(true);
    };

    // Mock Models
    const mockSender = { _id: "sender_id", name: "Sender User", fcmToken: "sender_token", coin: 1000, isBlock: false };
    const mockReceiver = { _id: "receiver_id", name: "Receiver User", fcmToken: "receiver_token", isBlock: false };
    const mockGift = { _id: "gift_id", coin: 100, image: "gift.png" };
    const mockVideo = { _id: "video_id", userId: "receiver_id" };

    User.findById = (id) => {
        if (id === "sender_id") return Promise.resolve(mockSender);
        if (id === "receiver_id") return Promise.resolve(mockReceiver);
        return Promise.resolve(null);
    };

    Gift.findById = () => Promise.resolve(mockGift);
    Video.findById = () => Promise.resolve(mockVideo);
    LiveVideo.findById = () => Promise.resolve(mockVideo);
    User.updateOne = () => Promise.resolve({});
    const History = require("./models/history.model");
    History.create = () => Promise.resolve({});

    const giftController = require("./controllers/client/gift.controller");

    // 1. Test sendGiftByUser
    console.log("\nTesting sendGiftByUser...");
    sentNotifications.length = 0;
    const req1 = { query: { userId: "sender_id", videoId: "video_id", giftId: "gift_id" } };
    const res1 = { status: () => ({ json: () => { } }) };
    await giftController.sendGiftByUser(req1, res1);

    if (sentNotifications.length === 2) {
        console.log("✅ sendGiftByUser triggered dual notifications.");
    } else {
        console.log(`❌ sendGiftByUser failed to trigger dual notifications. Found: ${sentNotifications.length}`);
    }

    // 2. Test sendGiftTolive
    console.log("\nTesting sendGiftTolive...");
    sentNotifications.length = 0;
    const req2 = { query: { userId: "sender_id", videoId: "video_id", giftId: "gift_id" } };
    const res2 = { status: () => ({ json: () => { } }) };
    await giftController.sendGiftTolive(req2, res2);

    if (sentNotifications.length === 2) {
        console.log("✅ sendGiftTolive triggered dual notifications.");
    } else {
        console.log(`❌ sendGiftTolive failed to trigger dual notifications. Found: ${sentNotifications.length}`);
    }

    console.log("\nVerification Complete.");
}

verifyGiftNotifications().catch(err => console.error("Verification error:", err));
