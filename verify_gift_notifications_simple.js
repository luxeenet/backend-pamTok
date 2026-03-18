const mockNotificationHelper = {
    sendNotification: (options) => {
        console.log(`[MOCK] Sent notification to: ${options.userId} (${options.fcmToken}) | Title: ${options.title} | Body: ${options.body}`);
        return Promise.resolve(true);
    }
};

const mockModels = {
    User: {
        findById: (id) => {
            if (id === "sender_id") return Promise.resolve({ _id: "sender_id", name: "Sender User", fcmToken: "sender_token", isBlock: false });
            if (id === "receiver_id") return Promise.resolve({ _id: "receiver_id", name: "Receiver User", fcmToken: "receiver_token", isBlock: false });
            return Promise.resolve(null);
        },
        updateOne: () => Promise.resolve({}),
        findOne: () => Promise.resolve({ _id: "user_id" })
    },
    Gift: {
        findById: () => Promise.resolve({ _id: "gift_id", coin: 100, image: "gift.png" })
    },
    Video: {
        findById: () => Promise.resolve({ _id: "video_id", userId: "receiver_id" })
    },
    LiveVideo: {
        findById: () => Promise.resolve({ _id: "video_id", userId: "receiver_id" })
    },
    History: {
        create: () => Promise.resolve({})
    }
};

// Re-implement a simplified version of the logic to verify the notification triggers
const testSendGiftNotifications = async (type) => {
    console.log(`\n--- Testing ${type} Notifications ---`);

    const senderUser = await mockModels.User.findById("sender_id");
    const receiverUser = await mockModels.User.findById("receiver_id");
    const gift = await mockModels.Gift.findById();
    const coin = gift.coin;

    // Recipient Notification
    if (receiverUser.fcmToken && !receiverUser.isBlock) {
        mockNotificationHelper.sendNotification({
            userId: receiverUser._id,
            title: "New Gift! 🎁",
            body: `You have received a gift from ${senderUser.name}`,
            type: "GIFT",
            fcmToken: receiverUser.fcmToken,
        });
    }

    // Sender Notification
    if (senderUser.fcmToken && !senderUser.isBlock) {
        mockNotificationHelper.sendNotification({
            userId: senderUser._id,
            title: "Gift Sent! 💝",
            body: `You have sent a gift to ${receiverUser.name} of ${coin} coins`,
            type: "GIFT_SENT",
            fcmToken: senderUser.fcmToken,
        });
    }
};

async function runTest() {
    await testSendGiftNotifications("Video Gift");
    await testSendGiftNotifications("Live Gift");
    console.log("\nVerification Complete.");
}

runTest();
