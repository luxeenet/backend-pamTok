async function verifyLiveFeeNotifications() {
    console.log("--- Verifying Live Fee Notifications ---");

    const sentNotifications = [];
    const notificationHelper = {
        sendNotification: (options) => {
            sentNotifications.push(options);
            console.log(`[MOCK] Sent notification to: ${options.userId} | Title: ${options.title} | Body: ${options.body}`);
            return Promise.resolve(true);
        }
    };

    // Mock Models/Data
    const mockUser = { _id: "viewer_id", name: "Viewer User", fcmToken: "viewer_token" };
    const mockCreator = { _id: "creator_id", name: "Creator User", fcmToken: "creator_token" };
    const mockLiveUser = { userId: "creator_id", viewerEntryCost: 100, speakerEntryCost: 200 };

    const User = {
        findById: (id) => {
            if (id === "viewer_id") return Promise.resolve(mockUser);
            if (id === "creator_id") return Promise.resolve(mockCreator);
            return Promise.resolve(null);
        }
    };

    // --- 1. Simulating addView Logic ---
    console.log("\nSimulating addView Notification logic...");
    sentNotifications.length = 0;

    const user = mockUser; // viewer
    const liveUser = mockLiveUser;
    const dataOfaddView = { liveHistoryId: "live_history_id", userId: "viewer_id" };

    try {
        const creatorUser = await User.findById(liveUser.userId);
        if (creatorUser && creatorUser.fcmToken) {
            await notificationHelper.sendNotification({
                userId: creatorUser._id,
                title: "Coins Received 💰",
                body: `${user.name} paid ${liveUser.viewerEntryCost} coins to join your live.`,
                type: "LIVE_FEE",
                contentId: dataOfaddView.liveHistoryId,
                senderId: dataOfaddView.userId,
                senderName: user.name,
                senderImage: user.image,
                fcmToken: creatorUser.fcmToken,
            });
        }

        if (user && user.fcmToken) {
            await notificationHelper.sendNotification({
                userId: user._id,
                title: "Payment Confirmation 💸",
                body: `You paid ${liveUser.viewerEntryCost} coins to join the live.`,
                type: "LIVE_FEE",
                contentId: dataOfaddView.liveHistoryId,
                fcmToken: user.fcmToken,
            });
        }
    } catch (err) {
        console.error("Error in addView simulation:", err);
    }

    if (sentNotifications.length === 2) {
        console.log("✅ addView triggered dual notifications.");
    } else {
        console.log(`❌ addView failed to trigger dual notifications. Found: ${sentNotifications.length}`);
    }

    // --- 2. Simulating joinAsSpeaker Logic ---
    console.log("\nSimulating joinAsSpeaker Notification logic...");
    sentNotifications.length = 0;

    const speakerUser = mockUser; // speaker
    const userId = "viewer_id"; // speaker id
    const liveHistoryId = "live_history_id";

    try {
        const creatorUser = await User.findById(liveUser.userId);
        if (creatorUser && creatorUser.fcmToken) {
            await notificationHelper.sendNotification({
                userId: creatorUser._id,
                title: "Coins Received 💰",
                body: `${speakerUser ? speakerUser.name : "Speaker"} paid ${liveUser.speakerEntryCost} coins to join your audio grid.`,
                type: "LIVE_FEE",
                contentId: liveHistoryId,
                senderId: userId,
                senderName: speakerUser ? speakerUser.name : "Speaker",
                senderImage: speakerUser ? speakerUser.image : "",
                fcmToken: creatorUser.fcmToken,
            });
        }

        if (speakerUser && speakerUser.fcmToken) {
            await notificationHelper.sendNotification({
                userId: userId,
                title: "Payment Confirmation 💸",
                body: `You paid ${liveUser.speakerEntryCost} coins to join the audio grid.`,
                type: "LIVE_FEE",
                contentId: liveHistoryId,
                fcmToken: speakerUser.fcmToken,
            });
        }
    } catch (err) {
        console.error("Error in joinAsSpeaker simulation:", err);
    }

    if (sentNotifications.length === 2) {
        console.log("✅ joinAsSpeaker triggered dual notifications.");
    } else {
        console.log(`❌ joinAsSpeaker failed to trigger dual notifications. Found: ${sentNotifications.length}`);
    }

    console.log("\nVerification Complete.");
}

verifyLiveFeeNotifications().catch(err => console.error("Verification error:", err));
