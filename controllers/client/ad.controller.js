const AdCampaign = require("../../models/adCampaign.model");
const User = require("../../models/user.model");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const mongoose = require("mongoose");

// --- UTILS ---
const { deleteFiles } = require("../../util/deletefile");

/**
 * Create a new Ad Campaign
 */
exports.createCampaign = async (req, res) => {
    try {
        const { userId, type, contentId, targetCountries, totalBudgetViews, ctaLabel, ctaLink } = req.body;

        if (!userId || !type || !contentId || !totalBudgetViews || !ctaLink) {
            return res.status(200).json({ status: false, message: "Missing required fields." });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(200).json({ status: false, message: "User not found." });
        }

        // 1. Requirement: User must have ad posting permission
        if (!user.canPostAd) {
            return res.status(200).json({ status: false, message: "You don't have permission to create ad campaigns. Contact admin." });
        }

        // 2. Pricing Logic (Using dynamic settings)
        const pricePer1000Views = global.settingJSON ? (global.settingJSON.adCostPer1000Views || 10) : 10;
        const totalPrice = (totalBudgetViews / 1000) * pricePer1000Views;

        if (user.coin < totalPrice) {
            return res.status(200).json({ status: false, message: `Insufficient balance. You need ${totalPrice} coins for ${totalBudgetViews} views.` });
        }


        // 3. Mark Content as Ad
        const Model = type === "video" ? Video : Post;
        const content = await Model.findById(contentId);
        if (!content) {
            return res.status(200).json({ status: false, message: "Content not found." });
        }

        // Deduct coins
        user.coin -= totalPrice;
        await user.save();

        // Create Campaign
        const campaign = new AdCampaign({
            advertiserId: userId,
            targetCountries: Array.isArray(targetCountries) ? targetCountries : [targetCountries],
            totalBudgetViews,
            ctaLabel: ctaLabel || "Learn More",
            ctaLink,
            status: "pending",
            [type === "video" ? "videoId" : "postId"]: contentId
        });

        await campaign.save();

        // Update content reference
        content.isAd = true;
        content.campaignId = campaign._id;
        await content.save();

        return res.status(200).json({
            status: true,
            message: "Ad campaign created successfully!",
            campaign
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

/**
 * Reach Estimation Logic
 */
exports.getReachEstimation = async (req, res) => {
    try {
        const { targetCountries } = req.query;
        if (!targetCountries) {
            return res.status(200).json({ status: false, message: "Target countries required." });
        }

        const countries = Array.isArray(targetCountries) ? targetCountries : targetCountries.split(",");

        // Count potential users in these countries
        const potentialUsers = await User.countDocuments({
            country: { $in: countries.map(c => new RegExp(c.trim(), "i")) },
            isBlock: false
        });

        // Strategy: Estimation is based on active user base
        // Assume 30% of users are active in a given week
        const estimatedReach = Math.floor(potentialUsers * 0.3);

        return res.status(200).json({
            status: true,
            targetCountries: countries,
            potentialUserBase: potentialUsers,
            estimatedWeeklyReach: estimatedReach
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

/**
 * campaign Analytics (Real-time)
 */
exports.getCampaignAnalytics = async (req, res) => {
    try {
        const { campaignId } = req.query;
        if (!campaignId) return res.status(200).json({ status: false, message: "campaignId required." });

        const campaign = await AdCampaign.findById(campaignId)
            .populate("videoId")
            .populate("postId");

        if (!campaign) {
            return res.status(200).json({ status: false, message: "Campaign not found." });
        }

        const performance = (campaign.deliveredViews / campaign.totalBudgetViews) * 100;

        return res.status(200).json({
            status: true,
            campaign: {
                id: campaign._id,
                status: campaign.status,
                deliveredViews: campaign.deliveredViews,
                totalBudgetViews: campaign.totalBudgetViews,
                performancePercentage: performance.toFixed(2),
                ctaLabel: campaign.ctaLabel,
                ctaLink: campaign.ctaLink,
                targetCountries: campaign.targetCountries,
                createdAt: campaign.createdAt
            }
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};

/**
 * List Campaign for a User
 */
exports.getMyCampaigns = async (req, res) => {
    try {
        const { userId } = req.query;
        if (!userId) return res.status(200).json({ status: false, message: "userId required." });

        const campaigns = await AdCampaign.find({ advertiserId: userId })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            status: true,
            campaigns
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: "Internal Server Error" });
    }
};
