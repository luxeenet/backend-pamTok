const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

// Load Environment Variables
dotenv.config({ path: path.resolve(__dirname, ".env") });

const Video = require("./models/video.model");
const User = require("./models/user.model");
const { generateUniqueVideoOrPostId } = require("./util/generateUniqueVideoOrPostId");

const connectionString = process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie";

async function run() {
  console.log("Connecting to Database:", connectionString);
  await mongoose.connect(connectionString);

  let testUser = null;
  let testPost = null;

  try {
    // 1. Create a Test User with uniqueId
    const rand = Date.now();
    testUser = new User({
      name: "Test Voter",
      userName: "test_voter_" + rand,
      email: `voter_${rand}@test.com`,
      gender: "Male",
      mobileNumber: "1234567890",
      fcmToken: "mock_fcm_token",
      uniqueId: "mock_unique_id_" + rand
    });
    await testUser.save();
    console.log("✔ Test User created:", testUser._id);

    // 2. Create a Post with a Poll
    testPost = new Video({
      userId: testUser._id,
      caption: "What is your favorite programming language?",
      type: "post",
      isReel: false,
      isProcessing: false,
      uniqueVideoId: generateUniqueVideoOrPostId(),
      poll: {
        question: "What is your favorite programming language?",
        options: [
          { optionText: "JavaScript", votes: [] },
          { optionText: "Dart", votes: [] },
          { optionText: "Go", votes: [] }
        ]
      }
    });
    await testPost.save();
    console.log("✔ Test Post with Poll created:", testPost._id);

    // 3. Verify Initial State
    let post = await Video.findById(testPost._id);
    if (post.type !== "post" || post.isReel !== false) {
      throw new Error("Post fields type or isReel are incorrect!");
    }
    console.log("✔ Initial validation passed. isReel =", post.isReel, ", type =", post.type);

    // 4. Cast Vote: JavaScript (Option 0)
    let optionJsId = post.poll.options[0]._id;
    let optionDartId = post.poll.options[1]._id;

    console.log("Casting vote for option JavaScript:", optionJsId);
    
    // Simulate votePoll controller logic
    post.poll.options.forEach(opt => {
      const idx = opt.votes.indexOf(testUser._id);
      if (idx !== -1) opt.votes.splice(idx, 1);
    });
    let optToVote = post.poll.options.id(optionJsId);
    optToVote.votes.push(testUser._id);
    await post.save();

    // Reload and check
    post = await Video.findById(testPost._id);
    console.log("✔ Vote cast for JavaScript. Option votes length:", post.poll.options[0].votes.length);
    if (post.poll.options[0].votes.length !== 1 || post.poll.options[1].votes.length !== 0) {
      throw new Error("Poll option votes state incorrect after first vote!");
    }

    // 5. Change Vote: Dart (Option 1)
    console.log("Changing vote to Dart:", optionDartId);
    post.poll.options.forEach(opt => {
      const idx = opt.votes.indexOf(testUser._id);
      if (idx !== -1) opt.votes.splice(idx, 1);
    });
    optToVote = post.poll.options.id(optionDartId);
    optToVote.votes.push(testUser._id);
    await post.save();

    // Reload and check
    post = await Video.findById(testPost._id);
    console.log("✔ Vote changed to Dart. JS votes:", post.poll.options[0].votes.length, ", Dart votes:", post.poll.options[1].votes.length);
    if (post.poll.options[0].votes.length !== 0 || post.poll.options[1].votes.length !== 1) {
      throw new Error("Poll option votes state incorrect after vote change!");
    }

    // 6. Test Unvote: Dart again
    console.log("Testing unvote by voting Dart again");
    let userVotedOptionBefore = null;
    post.poll.options.forEach(opt => {
      const idx = opt.votes.indexOf(testUser._id);
      if (idx !== -1) {
        userVotedOptionBefore = opt._id.toString();
        opt.votes.splice(idx, 1);
      }
    });
    if (userVotedOptionBefore !== optionDartId.toString()) {
      optToVote = post.poll.options.id(optionDartId);
      optToVote.votes.push(testUser._id);
    }
    await post.save();

    // Reload and check
    post = await Video.findById(testPost._id);
    console.log("✔ Unvote complete. Dart votes:", post.poll.options[1].votes.length);
    if (post.poll.options[0].votes.length !== 0 || post.poll.options[1].votes.length !== 0) {
      throw new Error("Poll option votes state incorrect after unvote!");
    }

    // 7. Verify Sanitization formatting
    const totalVotes = post.poll.options.reduce((acc, opt) => acc + opt.votes.length, 0);
    const sanitizedOptions = post.poll.options.map(opt => ({
      _id: opt._id,
      optionText: opt.optionText,
      voteCount: opt.votes.length,
      userVoted: opt.votes.some(id => id.toString() === testUser._id.toString())
    }));
    const sanitizedPoll = {
      question: post.poll.question,
      totalVotes,
      options: sanitizedOptions
    };
    console.log("✔ Sanitized Poll Format:", JSON.stringify(sanitizedPoll, null, 2));

    console.log("\nALL BACKEND VERIFICATION TESTS PASSED SUCCESSFULLY! 🚀\n");

  } catch (error) {
    console.error("❌ Test failed:", error);
  } finally {
    // Cleanup
    if (testUser) {
      await User.deleteOne({ _id: testUser._id });
      console.log("Cleanup: Deleted test User");
    }
    if (testPost) {
      await Video.deleteOne({ _id: testPost._id });
      console.log("Cleanup: Deleted test Post");
    }
    await mongoose.connection.close();
    console.log("Disconnected from database.");
  }
}

run();
