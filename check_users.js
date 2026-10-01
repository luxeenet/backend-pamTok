const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const User = require("./models/user.model");
    const Video = require("./models/video.model");

    const users = await User.find({}, "_id name userName").lean();
    console.log("Users in DB:", users);

    const videos = await Video.find({}, "_id userId caption").lean();
    console.log("Videos in DB:", videos);

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

run();
