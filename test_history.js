const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const WatchHistory = require("./models/watchHistory.model");
    const Video = require("./models/video.model");
    const Playlist = require("./models/playlist.model");

    const count = await WatchHistory.countDocuments();
    console.log("Total WatchHistory records:", count);

    const history = await WatchHistory.find().populate("videoId").limit(20).lean();
    console.log("First 20 Watch History Records:");
    history.forEach((h, i) => {
      if (h.videoId) {
        console.log(`[${i}] HistoryId: ${h._id}, User: ${h.userId}, VideoId: ${h.videoId._id}, Caption: "${h.videoId.caption}", isReel: ${h.videoId.isReel}, playlistId: ${h.videoId.playlistId}`);
      } else {
        console.log(`[${i}] HistoryId: ${h._id}, User: ${h.userId}, VideoId: null`);
      }
    });

    const playlistVideos = await Video.find({ playlistId: { $ne: null } }).limit(5).lean();
    console.log("\nSample playlist videos in DB:");
    playlistVideos.forEach((v, i) => {
      console.log(`[${i}] VideoId: ${v._id}, Caption: "${v.caption}", isReel: ${v.isReel}, playlistId: ${v.playlistId}`);
    });

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

run();
