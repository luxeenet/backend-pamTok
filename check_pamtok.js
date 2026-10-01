const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    const User = require("./models/user.model");
    const user = await User.findOne({ userName: "pamtok" }).lean();
    console.log("PAMTOK_USER_DATA:" + JSON.stringify(user));
    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}
run();
