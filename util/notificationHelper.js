const Notification = require("../models/notification.model");
const admin = require("./privateKey");

/**
 * Sends a notification to a user and saves it to the database.
 * @param {Object} options - Notification options
 * @param {string} options.userId - Recipient User ID
 * @param {string} options.title - Notification title
 * @param {string} options.body - Notification body
 * @param {string} options.type - Notification type (e.g., LIKE, CHAT, etc.)
 * @param {string} options.contentId - ID of the target content (Post, User, etc.)
 * @param {string} options.senderId - Sender User ID
 * @param {string} options.senderName - Sender Name
 * @param {string} options.senderImage - Sender Image URL
 * @param {string} options.ownerId - Owner of the content (Video/Post)
 * @param {string} options.fcmToken - Recipient FCM Token
 * @param {string} [options.image] - Notification image URL (for rich notifications)
 * @param {string} [options.link] - Deep link or external URL
 */
const sendNotification = async (options) => {
    try {
        const {
            userId,
            title,
            body,
            type,
            contentId,
            commentId,
            senderId,
            senderName,
            senderImage,
            ownerId,
            fcmToken,
            image,
            link,
        } = options;

        // 1. Save to Database
        if (userId) {
            const notification = new Notification({
                userId,
                title,
                body,
                type,
                contentId,
                commentId,
                senderId,
                senderName,
                senderImage,
                ownerId,
            });

            await notification.save();
            console.log(`Notification saved to DB for user: ${userId}`);
        }

        // 2. Send Push Notification via FCM
        if (fcmToken && fcmToken !== "") {
            const firebaseAdmin = await admin(); // Get initialized firebase-admin instance
            if (firebaseAdmin) {

                // Helper to ensure absolute URL
                const getAbsoluteUrl = (url) => {
                    if (!url || url === "") return "";
                    if (url.startsWith("http") || url.startsWith("https")) return url;
                    return `https://realapi.pamtok.com/${url.startsWith("/") ? url.slice(1) : url}`;
                };

                const finalImage = getAbsoluteUrl(image);
                const finalSenderImage = getAbsoluteUrl(senderImage);

                const payload = {
                    token: fcmToken,
                    notification: {
                        title,
                        body,
                        ...(finalImage && finalImage !== "" ? { image: finalImage } : {}),
                    },
                    data: {
                        type: type || "CHAT",
                        contentId: contentId ? contentId.toString() : "",
                        commentId: commentId ? commentId.toString() : "",
                        senderId: senderId ? senderId.toString() : "",
                        senderName: senderName || "",
                        senderImage: finalSenderImage || "",
                        ownerId: ownerId ? ownerId.toString() : "",
                        ...(finalImage && finalImage !== "" ? { image: finalImage } : {}),
                        link: link || "",
                        click_action: "FLUTTER_NOTIFICATION_CLICK", // High priority for background popup
                    },
                    android: {
                        priority: "high",
                        notification: {
                            channelId: "high_importance_channel",
                            ...(finalImage && finalImage !== "" ? { imageUrl: finalImage } : {}),
                        },
                    },
                    apns: {
                        payload: {
                            aps: {
                                contentAvailable: true,
                                mutableContent: true, // Required for rich notifications on iOS
                            },
                        },
                        fcm_options: {
                            ...(finalImage && finalImage !== "" ? { image: finalImage } : {}),
                        },
                        headers: {
                            "apns-priority": "10",
                        },
                    },
                };

                firebaseAdmin
                    .messaging()
                    .send(payload)
                    .then((response) => {
                        console.log("FCM Notification sent successfully:", response);
                    })
                    .catch((error) => {
                        console.error("Error sending FCM notification:", error);
                    });
            }
        }

        return true;
    } catch (error) {
        console.error("Error in sendNotification helper:", error);
        return null;
    }
};

module.exports = { sendNotification };
