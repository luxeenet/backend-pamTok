const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const Video = require("./models/video.model");
    const Playlist = require("./models/playlist.model");
    const WatchHistory = require("./models/watchHistory.model");
    const User = require("./models/user.model");

    console.log("Total Users:", await User.countDocuments());
    console.log("Total Playlists:", await Playlist.countDocuments());
    console.log("Total Videos:", await Video.countDocuments());
    console.log("Videos with playlistId NOT null:", await Video.countDocuments({ playlistId: { $ne: null } }));
    console.log("Total WatchHistory records:", await WatchHistory.countDocuments());

    const allPlaylists = await Playlist.find().lean();
    console.log("All Playlists:", JSON.stringify(allPlaylists, null, 2));

    const playlistVideos = await Video.find({ playlistId: { $ne: null } }).lean();
    console.log("All Playlist Videos:", JSON.stringify(playlistVideos, null, 2));

    const watchHistoryEntries = await WatchHistory.find().lean();
    console.log("All WatchHistory entries:", JSON.stringify(watchHistoryEntries, null, 2));

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

run();
