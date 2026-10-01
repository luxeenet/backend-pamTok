const dotenv = require("dotenv");
dotenv.config();

const ModerationService = require("./services/moderation.service");
const path = require("path");

async function run() {
    try {
        console.log("Testing Sightengine Image Moderation on male.png...");
        const imagePath = path.resolve("storage/male.png");
        
        // This should return false (safe image)
        const result = await ModerationService.moderateImage(imagePath);
        console.log("Result for male.png:", result);
        
        if (result === false) {
            console.log("SUCCESS: Image moderation check completed and correctly identified safe image.");
        } else {
            console.log("WARNING: Unexpected moderation result:", result);
        }
    } catch (error) {
        console.error("Test failed with error:", error);
        process.exit(1);
    }
}

run();
