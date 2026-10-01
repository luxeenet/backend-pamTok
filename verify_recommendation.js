const mongoose = require("mongoose");
const RecommendationService = require("./services/recommendation.service");
const User = require("./models/user.model");
require("dotenv").config(); // If you use dotenv

async function testRecommendation() {
    try {
        const mongoUri = process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie";
        console.log(`Connecting to: ${mongoUri}`);
        await mongoose.connect(mongoUri);

        console.log("Connected to MongoDB");

        // Find a test user
        const testUser = await User.findOne({ isBlock: false, isFake: false });
        if (!testUser) {
            console.log("No test user found.");
            return;
        }

        console.log(`Testing recommendations for User: ${testUser.name} (${testUser._id})`);

        // Get recommendations
        const following = []; // or fetch from FollowerFollowing
        const recommendations = await RecommendationService.getProfileRecommendations(
            testUser._id.toString(),
            following,
            2,
            { lat: 0, long: 0 } // dummy coords or use user coords
        );

        console.log("Recommendations Results:");
        console.log(JSON.stringify(recommendations, null, 2));

    } catch (error) {
        console.error("Test failed:", error);
    } finally {
        await mongoose.disconnect();
    }
}

testRecommendation();
