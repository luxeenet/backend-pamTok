const mongoose = require("mongoose");
const User = require("./models/user.model");
const MagicScanController = require("./controllers/client/magicScan.controller");
require("dotenv").config();

// MOCK Request/Response
const mockReq = (query, body) => ({ query, body });
const mockRes = () => {
    const res = {};
    res.status = (code) => {
        res.statusCode = code;
        return res;
    };
    res.json = (data) => {
        console.log("RESPONSE:", JSON.stringify(data, null, 2));
        return res;
    };
    return res;
};

async function runVerification() {
    console.log("Connecting to DB...");
    await mongoose.connect(process.env.MongoDb_Connection_String);
    console.log("Connected.");

    try {
        // Cleanup old test users
        await User.deleteMany({ email: { $regex: /test_magic_/ } });

        // 1. Create Main User (Me)
        const me = await User.create({
            name: "Test Me",
            email: "test_magic_me@gmail.com",
            location: { type: "Point", coordinates: [0, 0] }, // Null Island
            age: 25,
            gender: "Male",
            moreInterests: ["Coding", "Pizza"],
            isMagicScanVisible: true,
            magicScanSetup: true
        });

        // 2. Create Nearby User (Friend) - 100m away (approx 0.001 deg lat)
        const friend = await User.create({
            name: "Test Friend",
            email: "test_magic_friend@gmail.com",
            location: { type: "Point", coordinates: [0, 0.001] },
            age: 26,
            gender: "Female",
            moreInterests: ["Coding", "Travel"], // Common interest: Coding
            isMagicScanVisible: true
        });

        // 3. Create Distant User (Far) - 10 deg away
        const stranger = await User.create({
            name: "Test Stranger",
            email: "test_magic_stranger@gmail.com",
            location: { type: "Point", coordinates: [0, 10] },
            age: 25,
            gender: "Male",
            isMagicScanVisible: true
        });

        // 4. Create Age Mismatch User (Nearby but too old)
        const oldie = await User.create({
            name: "Test Oldie",
            email: "test_magic_oldie@gmail.com",
            location: { type: "Point", coordinates: [0, 0.001] },
            age: 50,
            gender: "Female",
            isMagicScanVisible: true
        });

        console.log("Users created. Testing Discovery...");

        // Test Discovery with 5km radius
        const req = mockReq({ lat: 0, long: 0, radius: 5000, userId: me._id.toString() });
        const res = mockRes();

        await MagicScanController.discoverUsers(req, res);

        console.log("Verification checks will be manual based on output above.");

    } catch (err) {
        console.error("Verification Error:", err);
    } finally {
        // Cleanup
        await User.deleteMany({ email: { $regex: /test_magic_/ } });
        await mongoose.connection.close();
    }
}

runVerification();
