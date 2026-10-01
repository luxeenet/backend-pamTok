const { RtcTokenBuilder, RtcRole } = require("agora-access-token");

/**
 * Generate Agora RTC Token
 * @param {String} channelName Channel Name (e.g. liveHistoryId)
 * @param {Number} role Role (1 for Publisher, 2 for Subscriber)
 * @param {Number} uid User ID (0 for wildcard)
 * @returns {String} Token
 */
exports.generateRtcToken = (channelName, role = RtcRole.SUBSCRIBER, uid = 0) => {
    const appId = process.env.AGORA_APP_ID;
    const appCertificate = process.env.AGORA_APP_CERTIFICATE;

    if (!appId || !appCertificate || appId === "YOUR_AGORA_APP_ID" || appId === "" || appCertificate === "YOUR_AGORA_APP_CERTIFICATE" || appCertificate === "") {
        console.warn("Agora credentials are not configured or are placeholders. Returning empty token.");
        return "";
    }

    const expirationTimeInSeconds = 3600 * 24; // 24 hours
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

    try {
        const token = RtcTokenBuilder.buildTokenWithUid(
            appId,
            appCertificate,
            channelName,
            uid,
            role,
            privilegeExpiredTs
        );
        return token;
    } catch (error) {
        console.error("Error generating Agora token:", error);
        return "";
    }
};
