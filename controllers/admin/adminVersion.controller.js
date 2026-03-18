const Version = require("../../models/version.model");
const User = require("../../models/user.model");
const { sendNotification } = require("../../util/notificationHelper");

// Add or update version
exports.addVersion = async (req, res) => {
    try {
        const { latestVersion, minSupportedVersion, platform, updateMessage, androidAppLink, iosAppLink, webAppLink, isForceUpdate } = req.body;

        if (!latestVersion || !platform) {
            return res.status(200).json({ status: false, message: "Latest version and platform are required." });
        }

        let version = await Version.findOne({ platform });

        if (version) {
            version.latestVersion = latestVersion;
            version.minSupportedVersion = minSupportedVersion || version.minSupportedVersion;
            version.updateMessage = updateMessage || version.updateMessage;
            version.androidAppLink = androidAppLink || version.androidAppLink;
            version.iosAppLink = iosAppLink || version.iosAppLink;
            version.webAppLink = webAppLink || version.webAppLink;
            version.isForceUpdate = isForceUpdate !== undefined ? isForceUpdate : version.isForceUpdate;
            version.releaseDate = new Date().toISOString().split('T')[0];
            await version.save();
        } else {
            version = new Version({
                latestVersion,
                minSupportedVersion,
                platform,
                updateMessage,
                androidAppLink,
                iosAppLink,
                webAppLink,
                isForceUpdate,
                releaseDate: new Date().toISOString().split('T')[0]
            });
            await version.save();
        }

        // Trigger notification to all users about the update
        const title = "New Update Available! 🚀";
        const body = updateMessage || `A new version (${latestVersion}) of Shortie is now available. Update now for a better experience!`;
        const image = "https://placehold.co/600x400/orange/white?text=New+Version+V" + latestVersion;
        const link = platform === "android" ? (androidAppLink || "https://pamtok.com") : (iosAppLink || "https://pamtok.com");

        // Send to all users (re-using the logic for now, should ideally be a shared helper)
        const users = await User.find({ fcmToken: { $ne: null, $ne: "" }, isBlock: false }).select("fcmToken");

        if (users.length > 0) {
            users.forEach(user => {
                sendNotification({
                    fcmToken: user.fcmToken,
                    title,
                    body,
                    image,
                    link,
                    type: "VERSION_UPDATE"
                });
            });
        }

        return res.status(200).json({
            status: true,
            message: "Version updated and notification sent to all users.",
            data: version
        });

    } catch (error) {
        console.error("Error in addVersion:", error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Get all versions
exports.getVersions = async (req, res) => {
    try {
        const versions = await Version.find();
        return res.status(200).json({ status: true, message: "Success", data: versions });
    } catch (error) {
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};
