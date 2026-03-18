const mongoose = require("mongoose");
const User = require("./models/user.model");
const Version = require("./models/version.model");
const notificationHelper = require("./util/notificationHelper");
const notificationController = require("./controllers/admin/notification.controller");
const adminVersionController = require("./controllers/admin/adminVersion.controller");

// Mocking mongoose to avoid actual DB connection for this dry run
async function runVerification() {
    console.log("--- Verifying Rich Notification Logic ---");

    // Mock User.find
    User.find = () => ({
        select: () => [
            { fcmToken: "mock_fcm_token_1" },
            { fcmToken: "mock_fcm_token_2" }
        ]
    });

    // Mock notificationHelper.sendNotification
    const sentNotifications = [];
    notificationHelper.sendNotification = (options) => {
        sentNotifications.push(options);
        console.log(`[MOCK] Sent notification to: ${options.fcmToken} | Title: ${options.title} | Image: ${options.image}`);
        return Promise.resolve(true);
    };

    // 1. Test notificationController.sendToAll
    console.log("\nTesting sendToAll...");
    const reqSendToAll = {
        body: {
            title: "Hello All!",
            body: "This is a rich notification test."
        }
    };
    const resSendToAll = {
        status: (code) => ({
            json: (data) => {
                console.log(`Res (status ${code}):`, data);
                return data;
            }
        })
    };

    await notificationController.sendToAll(reqSendToAll, resSendToAll);

    // 2. Test adminVersionController.addVersion
    console.log("\nTesting addVersion (Version Update Notification)...");

    // Mock Version.findOne and Version.prototype.save
    Version.findOne = () => Promise.resolve(null);
    Version.prototype.save = function () { return Promise.resolve(this); };

    const reqAddVersion = {
        body: {
            latestVersion: "3.0.0",
            platform: "android",
            updateMessage: "Amazing new features in V3!"
        }
    };
    const resAddVersion = {
        status: (code) => ({
            json: (data) => {
                console.log(`Res (status ${code}):`, data);
                return data;
            }
        })
    };

    await adminVersionController.addVersion(reqAddVersion, resAddVersion);

    console.log("\nVerification Summary:");
    console.log(`Total notifications triggered (mocked): ${sentNotifications.length}`);
    const lastNotif = sentNotifications[sentNotifications.length - 1];
    if (lastNotif && lastNotif.image.includes("placehold.co")) {
        console.log("✅ Rich notification (image) logic confirmed.");
    } else {
        console.log("❌ Rich notification logic failed - missing dummy image.");
    }
}

runVerification().catch(err => console.error("Verification failed:", err));
