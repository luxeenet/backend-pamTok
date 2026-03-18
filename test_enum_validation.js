const mongoose = require("mongoose");
const Notification = require("./models/notification.model");

async function testValidation() {
    try {
        const notification = new Notification({
            userId: new mongoose.Types.ObjectId(), // mock ObjectId
            title: "Test",
            body: "Test",
            type: "LIVE_FEE"
        });
        await notification.validate();
        console.log("✅ Validation passed for LIVE_FEE!");
    } catch (err) {
        console.error("❌ Validation failed for LIVE_FEE:", err.message);
    }
}

testValidation();
