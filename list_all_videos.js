const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const Video = require("./models/video.model");
    const Playlist = require("./models/playlist.model");

    const videos = await Video.find({}).lean();
    console.log(`--- Total Videos in DB: ${videos.length} ---`);
    console.log(JSON.stringify(videos, null, 2));

    const playlists = await Playlist.find({}).lean();
    console.log(`--- Total Playlists in DB: ${playlists.length} ---`);
    console.log(JSON.stringify(playlists, null, 2));

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

run();
