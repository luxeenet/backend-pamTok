const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const Video = require("./models/video.model");
    const Playlist = require("./models/playlist.model");
    const User = require("./models/user.model");

    // 1. Get an existing user
    const user = await User.findOne({ userName: "test1" });
    if (!user) {
      console.error("Test user not found! Please run check_users.js or create a user first.");
      process.exit(1);
    }
    console.log("Using User:", user._id, user.userName);

    // 2. Clean up previous seed search data
    await Playlist.deleteMany({ title: /HLS/ });
    await Video.deleteMany({ caption: "HLS Playlist Video" });

    // 3. Create a Playlist
    const playlist = new Playlist({
      title: "HLS Playlist",
      description: "This is a test HLS Playlist containing horizontal videos.",
      image: "placeholder_playlist.jpg",
      userId: user._id,
      coins: 0,
      videoCount: 1,
      isBanned: false,
      showInFeed: true
    });
    await playlist.save();
    console.log("Created Playlist:", playlist._id, playlist.title);

    // 4. Create a Video belonging to the Playlist
    const playlistVideo = new Video({
      uniqueVideoId: "playlist-video-1",
      caption: "HLS Playlist Video",
      videoUrl: "placeholder",
      videoImage: "placeholder",
      songId: null,
      userId: user._id,
      viewCount: 10,
      likeCount: 5,
      commentCount: 2,
      isBanned: false,
      showInFeed: true,
      isProcessing: false,
      playlistId: playlist._id,
      playlistOrder: 1,
      isReel: false
    });
    await playlistVideo.save();
    console.log("Created Playlist Video:", playlistVideo._id, playlistVideo.caption);

    // 5. Update existing standalone video userIds to have a valid user
    const result = await Video.updateMany(
      { caption: /HLS/ },
      { userId: user._id }
    );
    console.log("Updated standalone videos:", result);

    await mongoose.disconnect();
    console.log("Seeding complete!");
  } catch (err) {
    console.error(err);
  }
}

run();
