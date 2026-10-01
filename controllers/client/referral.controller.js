const User = require("../../models/user.model");
const ReferralClick = require("../../models/referralClick.model");

exports.handleJoinRedirect = async (req, res) => {
  try {
    const refUniqueId = req.query.ref;
    if (!refUniqueId) {
      return res.redirect("https://pamtok.com");
    }

    const inviter = await User.findOne({ uniqueId: refUniqueId });
    if (inviter) {
      // Capture fingerprint data
      const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
      const userAgent = req.headers["user-agent"] || "";

      // Store matching click in DB
      await ReferralClick.create({
        ipAddress: ip,
        userAgent: userAgent,
        inviterId: inviter._id
      });
      console.log(`Referral click registered. Inviter uniqueId: ${refUniqueId}, IP: ${ip}`);
    }

    // Determine store redirection based on User-Agent
    const ua = (req.headers["user-agent"] || "").toLowerCase();
    const playStoreUrl = "https://play.google.com/store/apps/details?id=com.pamtok.app";
    const appStoreUrl = "https://apps.apple.com/app/pamtok/id6446700000"; // Replace with actual iOS app ID

    if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) {
      return res.redirect(appStoreUrl);
    } else if (ua.includes("android")) {
      return res.redirect(playStoreUrl);
    } else {
      return res.redirect("https://pamtok.com"); // Web fallback
    }
  } catch (error) {
    console.error("Error in handleJoinRedirect:", error);
    return res.redirect("https://pamtok.com");
  }
};
