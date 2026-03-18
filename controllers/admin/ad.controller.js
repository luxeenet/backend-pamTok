const AdCampaign = require("../../models/adCampaign.model");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const mongoose = require("mongoose");

/**
 * Get all pending ad campaigns
 */
exports.getPendingCampaigns = async (req, res) => {
    try {
        const campaigns = await AdCampaign.find({ status: "pending" })
            .populate("advertiserId", "name userName email image")
            .populate("videoId")
            .populate("postId")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            status: true,
            message: "All pending ad campaigns fetched successfully.",
            data: campaigns
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

/**
 * Accept or Reject an Ad Campaign
 */
exports.updateCampaignStatus = async (req, res) => {
    try {
        const { campaignId, status } = req.body;

        if (!campaignId || !["active", "completed", "pending"].includes(status)) {
            return res.status(200).json({ status: false, message: "Invalid campaignId or status." });
        }

        const campaign = await AdCampaign.findById(campaignId);
        if (!campaign) {
            return res.status(200).json({ status: false, message: "Campaign not found." });
        }

        campaign.status = status;
        await campaign.save();

        // --- SYNC VIDEO STATUS (NEW) ---
        if (campaign.videoId) {
            const video = await Video.findById(campaign.videoId);
            if (video) {
                if (status === "active") {
                    video.adStatus = "verified";
                } else if (status === "pending") {
                    video.adStatus = "pending";
                }
                // We don't automatically reject the video if campaign is just paused or completed
                await video.save();
            }
        }
        // ------------------------------

        return res.status(200).json({
            status: true,
            message: `Campaign status updated to ${status} successfully!`,
            campaign
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

/**
 * Get all campaigns (Admin view with filtering)
 */
exports.getAllCampaigns = async (req, res) => {
    try {
        const { status } = req.query;
        let query = {};
        if (status) query.status = status;

        const campaigns = await AdCampaign.find(query)
            .populate("advertiserId", "name userName email image")
            .populate("videoId")
            .populate("postId")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            status: true,
            message: "Ad campaigns fetched successfully.",
            data: campaigns
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};
