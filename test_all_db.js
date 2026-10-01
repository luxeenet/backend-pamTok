const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const Playlist = require("./models/playlist.model");
    const Video = require("./models/video.model");
    const User = require("./models/user.model");

    console.log("Total users in DB:", await User.countDocuments());
    console.log("Total playlists in DB:", await Playlist.countDocuments());
    console.log("Total videos in DB:", await Video.countDocuments());

    const playlists = await Playlist.find().lean();
    console.log("Playlists in DB:", JSON.stringify(playlists, null, 2));

    const playlistVideos = await Video.find({ playlistId: { $ne: null } }).lean();
    console.log("Playlist videos in DB:", JSON.stringify(playlistVideos, null, 2));

    const landscapeVideos = await Video.find({ isReel: false }).lean();
    console.log("Landscape videos in DB:", JSON.stringify(landscapeVideos, null, 2));

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

run();
