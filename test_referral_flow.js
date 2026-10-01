const mongoose = require("mongoose");
require("dotenv").config({ path: ".env" });

async function run() {
  try {
    await mongoose.connect(process.env.MongoDb_Connection_String || "mongodb://127.0.0.1:27017/shortie");
    console.log("Connected to MongoDB");

    const User = require("./models/user.model");
    const History = require("./models/history.model");
    const CoinPlan = require("./models/coinplan.model");
    const ReferralClick = require("./models/referralClick.model");

    // 1. Create a dummy inviter user
    const inviter = new User({
      name: "Affiliate Inviter",
      userName: "@inviter_" + Date.now(),
      uniqueId: "12345", // Numeric ID
      coin: 100,
      loginType: 2,
      email: "inviter_" + Date.now() + "@test.com",
    });
    await inviter.save();
    console.log("Inviter user created. ID:", inviter._id, "Numeric ID:", inviter.uniqueId);

    // 2. Test 1: Direct Referral via Numeric ID
    console.log("\n--- TEST 1: Direct Referral via Numeric ID ---");
    let invitee1 = new User({
      name: "Invitee Direct",
      userName: "@invitee_dir_" + Date.now(),
      uniqueId: "invitee_dir_" + Date.now(),
      coin: 0,
      loginType: 2,
      email: "invitee_dir_" + Date.now() + "@test.com",
    });

    // Simulate referredBy string input (referral code/numeric ID "12345")
    const inputReferralCode = "12345";
    const resolvedInviter = await User.findOne({ uniqueId: inputReferralCode });
    if (resolvedInviter) {
      invitee1.referredBy = resolvedInviter._id;
    }
    await invitee1.save();
    console.log("Direct Invitee saved. Referred By ID:", invitee1.referredBy);

    // 3. Test 2: Deferred Deep Link Fingerprint Matching
    console.log("\n--- TEST 2: Deferred deep link matching ---");
    const dummyIp = "192.168.1.50";
    const dummyUserAgent = "Mozilla/5.0 (Android; Mobile)";

    // Inviter shares link, click recorded in ReferralClick
    await ReferralClick.create({
      ipAddress: dummyIp,
      userAgent: dummyUserAgent,
      inviterId: inviter._id
    });
    console.log("Referral click registered for IP:", dummyIp);

    // New user registers without sending referredBy directly
    let invitee2 = new User({
      name: "Invitee Deferred",
      userName: "@invitee_def_" + Date.now(),
      uniqueId: "invitee_def_" + Date.now(),
      coin: 0,
      loginType: 2,
      email: "invitee_def_" + Date.now() + "@test.com",
    });

    // Backend matches click by IP + User-Agent fingerprint
    const match = await ReferralClick.findOne({ ipAddress: dummyIp, userAgent: dummyUserAgent }).sort({ createdAt: -1 });
    if (match) {
      invitee2.referredBy = match.inviterId;
    }
    await invitee2.save();
    console.log("Deferred Invitee saved. Referred By ID:", invitee2.referredBy);

    // 4. Verify Coin Purchase Payout (20%)
    console.log("\n--- TEST 3: Coin Plan Purchase Reward ---");
    const coinPlan = new CoinPlan({
      coin: 2000,
      amount: 19.99,
      isActive: true,
    });
    await coinPlan.save();

    const referralBonus = Math.floor(coinPlan.coin * 0.20); // 400 coins
    console.log(`Simulating purchase. Plan coins: ${coinPlan.coin}, expected bonus: ${referralBonus}`);

    if (invitee2.referredBy) {
      await Promise.all([
        User.updateOne({ _id: invitee2.referredBy }, { $inc: { coin: referralBonus } }),
        History.create({
          userId: invitee2.referredBy,
          otherUserId: invitee2._id,
          coin: referralBonus,
          reason: "20% Affiliate reward from invitee purchase",
          type: 12,
          uniqueId: "test_ref_tx_" + Date.now(),
          date: new Date().toLocaleString(),
        })
      ]);
    }

    const updatedInviter = await User.findById(inviter._id);
    console.log("\n--- Verification Results ---");
    console.log("Invitee 1 referredBy correct:", invitee1.referredBy.equals(inviter._id) ? "PASS" : "FAIL");
    console.log("Invitee 2 referredBy correct (Deferred):", invitee2.referredBy.equals(inviter._id) ? "PASS" : "FAIL");
    console.log("Inviter Balance (Expected: 100 + 400 = 500):", updatedInviter.coin);

    // Cleanup
    await User.deleteMany({ _id: { $in: [inviter._id, invitee1._id, invitee2._id] } });
    await ReferralClick.deleteMany({ inviterId: inviter._id });
    await CoinPlan.deleteOne({ _id: coinPlan._id });
    await History.deleteMany({ userId: inviter._id });
    console.log("\nCleanup successful.");

    await mongoose.disconnect();
  } catch (err) {
    console.error("Test execution failed:", err);
  }
}

run();
