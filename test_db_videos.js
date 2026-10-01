const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const Video = require("./models/video.model");
    const count = await Video.countDocuments();
    console.log("Total videos in DB:", count);

    const battles = await Video.countDocuments({ isReelBattle: true });
    console.log("Reels Battle videos:", battles);

    const sample = await Video.find().limit(3).lean();
    console.log("Sample Videos:", JSON.stringify(sample, null, 2));

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

run();
