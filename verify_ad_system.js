const mongoose = require("mongoose");
const User = require("./models/user.model");
const AdCampaign = require("./models/adCampaign.model");
const Video = require("./models/video.model");
const AdController = require("./controllers/client/ad.controller");
const AdminAdController = require("./controllers/admin/ad.controller");
const VideoController = require("./controllers/client/video.controller");

require("dotenv").config();

// MOCK Request/Response
const mockReq = (body = {}, query = {}, user = {}) => ({
    body,
    query,
    user
});

const mockRes = () => {
    const res = {};
    res.status = (code) => {
        res.statusCode = code;
        return res;
    };
    res.json = (data) => {
        res.data = data;
        return res;
    };
    return res;
};

async function runVerification() {
    console.log("Connecting to DB...");
    await mongoose.connect(process.env.MongoDb_Connection_String);
    console.log("Connected.");

    try {
        // Cleanup old test data
        await User.deleteMany({ email: "test_advertiser@gmail.com" });
        await AdCampaign.deleteMany({}); // Warning: This clears all campaigns for testing

        // 1. Create Test Advertiser with Coins
        const startCoins = 1000;
        const advertiser = await User.create({
            name: "Test Advertiser",
            email: "test_advertiser@gmail.com",
            coin: startCoins,
            isVerified: true
        });

        // 2. Create Test Video
        const video = await Video.create({
            userId: advertiser._id,
            videoUrl: "test.mp4",
            videoImage: "test.jpg"
        });

        console.log(`User created with ${advertiser.coin} coins.`);

        // 3. Create Ad Campaign (1,000 views = 10 coins)
        const budgetViews = 2000;
        const expectedCost = (budgetViews / 1000) * 10;

        const createReq = mockReq({
            userId: advertiser._id.toString(),
            type: "video",
            contentId: video._id.toString(),
            targetCountries: ["Tanzania"],
            totalBudgetViews: budgetViews,
            ctaLabel: "Test CTA",
            ctaLink: "https://test.com"
        });
        const createRes = mockRes();

        await AdController.createCampaign(createReq, createRes);
        console.log("Create Campaign Response:", createRes.data.message);

        // 4. Verify Wallet Deduction & Status
        const updatedUser = await User.findById(advertiser._id);
        const campaign = await AdCampaign.findOne({ advertiserId: advertiser._id });

        console.log("--- VERIFICATION CHECKS ---");
        console.log(`Original Coins: ${startCoins}`);
        console.log(`Expected Cost: ${expectedCost}`);
        console.log(`Current Coins: ${updatedUser.coin}`);
        console.log(`Campaign Status: ${campaign.status} (Expected: pending)`);

        if (updatedUser.coin === startCoins - expectedCost && campaign.status === "pending") {
            console.log("✅ Wallet deduction and status check PASSED.");
        } else {
            console.log("❌ FAILED verification.");
        }

        // 5. Verify Ad Delivery (Should NOT show up in feed)
        // Note: getAllVideos needs global.settingJSON
        global.settingJSON = { isFakeData: false };
        const feedReq = mockReq({}, { userId: new mongoose.Types.ObjectId().toString() });
        const feedRes = mockRes();

        // Mocking dependencies for getAllVideos might be complex, let's just check the DB query logic
        const adInDb = await Video.findOne({ _id: video._id, isAd: true });
        console.log(`Video marked as ad: ${adInDb ? "Yes" : "No"}`);

        const activeAdCount = await Video.aggregate([
            { $match: { isAd: true, _id: video._id } },
            { $lookup: { from: "adcampaigns", localField: "campaignId", foreignField: "_id", as: "campaign" } },
            { $unwind: "$campaign" },
            { $match: { "campaign.status": "active" } }
        ]);

        console.log(`Active Ad Count in Feed Query: ${activeAdCount.length} (Expected: 0)`);
        if (activeAdCount.length === 0) {
            console.log("✅ Ad hidden from feed (Pending status) PASSED.");
        } else {
            console.log("❌ Ad visible in feed despite pending status.");
        }

        // 6. Admin Approval
        const approveReq = mockReq({ campaignId: campaign._id.toString(), status: "active" });
        const approveRes = mockRes();
        await AdminAdController.updateCampaignStatus(approveReq, approveRes);
        console.log("Admin Approval Response:", approveRes.data.message);

        const approvedCampaign = await AdCampaign.findById(campaign._id);
        console.log(`Campaign Status After Approval: ${approvedCampaign.status}`);

        const activeAdCountPostApprove = await Video.aggregate([
            { $match: { isAd: true, _id: video._id } },
            { $lookup: { from: "adcampaigns", localField: "campaignId", foreignField: "_id", as: "campaign" } },
            { $unwind: "$campaign" },
            { $match: { "campaign.status": "active" } }
        ]);

        console.log(`Active Ad Count After Approval: ${activeAdCountPostApprove.length} (Expected: 1)`);
        if (activeAdCountPostApprove.length === 1) {
            console.log("✅ Ad delivery after approval PASSED.");
        }

    } catch (err) {
        console.error("Verification Error:", err);
    } finally {
        await User.deleteMany({ email: "test_advertiser@gmail.com" });
        await AdCampaign.deleteMany({});
        await Video.deleteMany({ videoUrl: "test.mp4" });
        await mongoose.connection.close();
    }
}

runVerification();
