const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

const User = require("./models/user.model");
const Video = require("./models/video.model");
const Post = require("./models/post.model");
const SleepCreator = require("./models/sleepCreator.model");

const SleepCreatorController = require("./controllers/client/sleepCreator.controller");
const VideoController = require("./controllers/client/video.controller");
const PostController = require("./controllers/client/post.controller");
const RecommendationService = require("./services/recommendation.service");

// Mock global settings needed by feed APIs
global.settingJSON = {
  isFakeData: true,
  autoPlayEnabled: true,
  deepLinkBaseUrl: "https://links.pamtok.com"
};

async function run() {
  let userA, userB, userC;
  let videoB, videoC;
  let postB, postC;

  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB for Sleep Creator verification test.");

    // Clean up any stale test data from previous runs if any
    await User.deleteMany({ email: { $in: ["usera@test.com", "userb@test.com", "userc@test.com"] } });
    await SleepCreator.deleteMany({});

    // 1. Create mock users
    userA = await User.create({
      name: "User A (Viewer)",
      userName: "@usera",
      email: "usera@test.com",
      identity: "usera_test",
      loginType: 2,
      uniqueId: "usera_unique_id"
    });
    userB = await User.create({
      name: "User B (Slept Creator)",
      userName: "@userb",
      email: "userb@test.com",
      identity: "userb_test",
      loginType: 2,
      uniqueId: "userb_unique_id"
    });
    userC = await User.create({
      name: "User C (Normal Creator)",
      userName: "@userc",
      email: "userc@test.com",
      identity: "userc_test",
      loginType: 2,
      uniqueId: "userc_unique_id"
    });

    console.log("Mock users created successfully.");

    // 2. Create mock videos and posts
    videoB = await Video.create({
      userId: userB._id,
      videoUrl: "http://example.com/videoB.mp4",
      videoImage: "http://example.com/videoB.jpg",
      isReel: true,
      caption: "Reel by User B",
      isFake: false,
      isBanned: false,
      uniqueVideoId: "unique_video_b"
    });
    videoC = await Video.create({
      userId: userC._id,
      videoUrl: "http://example.com/videoC.mp4",
      videoImage: "http://example.com/videoC.jpg",
      isReel: true,
      caption: "Reel by User C",
      isFake: false,
      isBanned: false,
      uniqueVideoId: "unique_video_c"
    });

    postB = await Post.create({
      userId: userB._id,
      postImage: "http://example.com/postB.jpg",
      caption: "Post by User B",
      isFake: false,
      isBanned: false,
      uniquePostId: "unique_post_b"
    });
    postC = await Post.create({
      userId: userC._id,
      postImage: "http://example.com/postC.jpg",
      caption: "Post by User C",
      isFake: false,
      isBanned: false,
      uniquePostId: "unique_post_c"
    });

    console.log("Mock videos and posts created successfully.");

    // 3. Test Sleep Toggle (Sleep User B)
    const mockRes = {
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.body = data;
        return this;
      }
    };

    const toggleReq = {
      query: {
        userId: userA._id.toString(),
        creatorId: userB._id.toString()
      }
    };

    console.log("Sleeping User B...");
    await SleepCreatorController.toggleSleepCreator(toggleReq, mockRes);
    console.log("Toggle Sleep response status:", mockRes.statusCode);
    console.log("Toggle Sleep response body:", mockRes.body);

    if (!mockRes.body.status || !mockRes.body.isSlept) {
      throw new Error("Failed to sleep User B");
    }

    // Verify sleep entry exists in database
    const dbEntry = await SleepCreator.findOne({ userId: userA._id, creatorId: userB._id });
    if (!dbEntry) {
      throw new Error("SleepCreator record not found in MongoDB!");
    }
    console.log("MongoDB SleepCreator record verified.");

    // 4. Test Video Feed Filtering & Scoring
    const feedRes = {
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.body = data;
        return this;
      }
    };

    const feedReq = {
      query: {
        userId: userA._id.toString(),
        type: "forYou",
        isPlaylist: "false",
        start: "1",
        limit: "10"
      }
    };

    console.log("Fetching video feed for User A...");
    await VideoController.getAllVideos(feedReq, feedRes);
    const feedVideos = (feedRes.body && feedRes.body.video) || [];
    console.log("Feed videos count:", feedVideos.length);

    const hasVideoB = feedVideos.some(v => v._id.toString() === videoB._id.toString());
    const hasVideoC = feedVideos.some(v => v._id.toString() === videoC._id.toString());

    console.log("Does feed have User B's video (should be false/filtered 95% of the time, or ranked last):", hasVideoB);
    console.log("Does feed have User C's video (should be true):", hasVideoC);

    if (hasVideoB) {
      const vidB = feedVideos.find(v => v._id.toString() === videoB._id.toString());
      console.log("User B's video score:", vidB.score);
      if (vidB.score > 0) {
        throw new Error("User B's video should be heavily penalized but got normal score: " + vidB.score);
      }
    }

    // 5. Test Post Feed Filtering
    const postRes = {
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.body = data;
        return this;
      }
    };

    const postReq = {
      query: {
        userId: userA._id.toString(),
        start: "1",
        limit: "10"
      }
    };

    console.log("Fetching post feed for User A...");
    await PostController.getAllPosts(postReq, postRes);
    const feedPosts = (postRes.body && postRes.body.post) || [];
    console.log("Feed posts count:", feedPosts.length);

    const hasPostB = feedPosts.some(p => p._id.toString() === postB._id.toString());
    const hasPostC = feedPosts.some(p => p._id.toString() === postC._id.toString());

    console.log("Does feed have User B's post (should be false/filtered 95% of the time, or ranked last):", hasPostB);
    console.log("Does feed have User C's post (should be true):", hasPostC);

    if (hasPostB) {
      const pB = feedPosts.find(p => p._id.toString() === postB._id.toString());
      console.log("User B's post score:", pB.score);
      if (pB.score > 0) {
        throw new Error("User B's post should be heavily penalized but got normal score: " + pB.score);
      }
    }

    // 6. Test Creator Recommendation Exclusion
    console.log("Checking creator recommendations for User A...");
    const recList = await RecommendationService.getProfileRecommendations(userA._id.toString(), []);
    console.log("Recommendations:", recList.map(r => r.name));
    const hasRecB = recList.some(r => r.userId.toString() === userB._id.toString());
    const hasRecC = recList.some(r => r.userId.toString() === userC._id.toString());

    console.log("Is User B recommended (should be false):", hasRecB);
    console.log("Is User C recommended (should be true):", hasRecC);

    if (hasRecB) {
      throw new Error("User B (slept creator) was recommended!");
    }

    // 7. Toggle sleep again (Wake up User B)
    const mockWakeRes = {
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.body = data;
        return this;
      }
    };

    console.log("Waking up User B...");
    await SleepCreatorController.toggleSleepCreator(toggleReq, mockWakeRes);
    console.log("Wake up response status:", mockWakeRes.statusCode);
    console.log("Wake up response body:", mockWakeRes.body);

    if (!mockWakeRes.body.status || mockWakeRes.body.isSlept) {
      throw new Error("Failed to wake up User B");
    }

    // Verify sleep entry is deleted
    const dbEntryDeleted = await SleepCreator.findOne({ userId: userA._id, creatorId: userB._id });
    if (dbEntryDeleted) {
      throw new Error("SleepCreator record still exists after waking up!");
    }
    console.log("MongoDB SleepCreator record deletion verified.");

    console.log("\n--- ALL TESTS PASSED SUCCESSFULLY! ---");

  } catch (err) {
    console.error("\n--- VERIFICATION TEST FAILED! ---");
    console.error(err);
  } finally {
    // Clean up database
    if (userA) await User.deleteOne({ _id: userA._id });
    if (userB) await User.deleteOne({ _id: userB._id });
    if (userC) await User.deleteOne({ _id: userC._id });
    if (videoB) await Video.deleteOne({ _id: videoB._id });
    if (videoC) await Video.deleteOne({ _id: videoC._id });
    if (postB) await Post.deleteOne({ _id: postB._id });
    if (postC) await Post.deleteOne({ _id: postC._id });
    await SleepCreator.deleteMany({});
    console.log("Database cleaned up.");
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB.");
  }
}

run();
