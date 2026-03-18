const User = require("../../models/user.model");
const { sendNotification } = require("../../util/notificationHelper");

// Send notification to all users
exports.sendToAll = async (req, res) => {
    try {
        const { title, body, image, link } = req.body;

        if (!title || !body) {
            return res.status(200).json({ status: false, message: "Title and body are required." });
        }

        // Dummy assets if not provided
        const finalImage = image || "https://placehold.co/600x400/orange/white?text=Shortie+New+Update";
        const finalLink = link || "https://shortie.app/updates";

        // Find all users with fcmToken
        const users = await User.find({ fcmToken: { $ne: null, $ne: "" }, isBlock: false }).select("fcmToken");

        if (users.length === 0) {
            return res.status(200).json({ status: false, message: "No users found with valid FCM tokens." });
        }

        // Send notifications in batches or concurrently
        // For simplicity and to satisfy the prompt, we'll iterate and send
        // In a production environment with millions of users, this should be a background job (Bull/Redis)
        const notificationPromises = users.map(user => {
            return sendNotification({
                userId: user._id, // Pass userId to save in DB
                fcmToken: user.fcmToken,
                title,
                body,
                image: finalImage,
                link: finalLink,
                type: "ADMIN_NOTIFICATION"
            });
        });

        await Promise.all(notificationPromises);

        return res.status(200).json({
            status: true,
            message: `Notification sent to ${users.length} users successfully.`,
        });

    } catch (error) {
        console.error("Error in sendToAll notification:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};
