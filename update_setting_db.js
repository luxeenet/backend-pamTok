const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    const connStr = process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie";
    console.log("Connecting to database:", connStr);
    await mongoose.connect(connStr);

    const Setting = require("./models/setting.model");
    
    // Find the latest settings document
    let setting = await Setting.findOne().sort({ createdAt: -1 });
    if (!setting) {
      console.log("No setting document found. Creating one...");
      setting = new Setting();
    }

    console.log("Old deepLinkBaseUrl:", setting.deepLinkBaseUrl);
    setting.deepLinkBaseUrl = "https://pamtok.com";
    await setting.save();
    console.log("New deepLinkBaseUrl saved successfully!");

    // Also update any other setting documents if multiple exist
    const updateResult = await Setting.updateMany({}, { $set: { deepLinkBaseUrl: "https://pamtok.com" } });
    console.log("Bulk update result:", updateResult);

    // Verify
    const verifySetting = await Setting.findOne().sort({ createdAt: -1 }).lean();
    console.log("Verified settings in DB:", verifySetting);

    await mongoose.disconnect();
    console.log("Disconnected from database.");
  } catch (err) {
    console.error("Database update error:", err);
  }
}
run();
