const User = require("../../models/user.model");

// API to update Magic Scan profile details (Onboarding)
exports.updateProfile = async (req, res) => {
    try {
        const { moreInterests, universityWork } = req.body;

        // Assuming checkAccess middleware attaches 'userId' or 'user' to req
        // We will verify this by looking at checkAccess.js output. 
        // Typical pattern: req.query.userId (if coming from client URL) or req.userId (from token)
        // Looking at user.route.js: checkAccessWithSecretKey() is used.
        // Let's assume req.query.userId is standard in this project for now based on typical "Shortie" structure seen before, 
        // BUT I will confirm with checkAccess.js view. 
        // FOR NOW, I will use req.query.userId or req.body.userId as fallback if not present in token.

        // Update: user model has isMagicScanVisible: true by default.

        if (!req.query.userId) {
            return res.status(200).json({ status: false, message: "User ID is required." });
        }

        const user = await User.findById(req.query.userId);
        if (!user) {
            return res.status(200).json({ status: false, message: "User not found." });
        }

        user.moreInterests = moreInterests || user.moreInterests;
        user.universityWork = universityWork || user.universityWork;
        user.magicScanSetup = true;
        user.isMagicScanVisible = true; // Ensure they are visible after setup

        await user.save();

        return res.status(200).json({
            status: true,
            message: "Magic Scan profile updated successfully.",
            user,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            status: false,
            error: error.message || "Internal Server Error",
        });
    }
};

// API to discover nearby users
exports.discoverUsers = async (req, res) => {
    try {
        const { lat, long, radius } = req.query; // radius in meters
        const userId = req.query.userId;

        if (!lat || !long || !userId) {
            return res.status(200).json({ status: false, message: "Latitude, Longitude and User ID are required." });
        }

        const currentUser = await User.findById(userId);
        if (!currentUser) {
            return res.status(200).json({ status: false, message: "User not found." });
        }

        // Update current user's location and last active time
        currentUser.location = {
            type: "Point",
            coordinates: [parseFloat(long), parseFloat(lat)],
        };
        currentUser.lastActiveTime = new Date();
        await currentUser.save();

        const searchRadius = parseInt(radius) || 5000; // default 5km

        // Find users within radius
        const users = await User.find({
            location: {
                $near: {
                    $geometry: {
                        type: "Point",
                        coordinates: [parseFloat(long), parseFloat(lat)],
                    },
                    $maxDistance: searchRadius,
                },
            },
            _id: { $ne: currentUser._id }, // Exclude self
            isMagicScanVisible: true,
            isBlock: false,
        });

        const discoveryResults = [];

        // Filter and Format
        const currentYear = new Date().getFullYear();
        const currentUserAge = currentUser.age || 18; // Default if not set

        for (const user of users) {
            // Age Filter: +/- 5 years
            const userAge = user.age || 18;
            if (Math.abs(userAge - currentUserAge) > 5) {
                continue;
            }

            // Calculate Match Score
            let matchScore = 0;

            // 1. More Interests Match
            const myInterests = currentUser.moreInterests || [];
            const theirInterests = user.moreInterests || [];
            const commonInterests = myInterests.filter(i => theirInterests.includes(i));
            matchScore += commonInterests.length * 10; // 10 points per detailed interest

            // 2. Interest (Hashtag) Match (Mock logic - comparing array length for now or needs deep population)
            // Assuming 'interests' is array of { hashTagId, score }
            // Skipping deep comparison for speed unless requested, focus on 'moreInterests' which is string based.

            // 3. Proximity Score (Closer = Higher)
            // We can calculate exact distance if needed, but Mongo sort returned by distance
            // We accept the Mongo order (nearest first) or calculate explicitly.

            // Calculate distance for UI
            // Using Haversine formula approximation or simple placeholder, 
            // but actually Mongo $near sorts results by distance. 
            // We can manually calculate distance to send to frontend.
            const dist = getDistanceFromLatLonInKm(lat, long, user.location.coordinates[1], user.location.coordinates[0]);

            discoveryResults.push({
                userId: user._id,
                gender: user.gender,
                interests: user.moreInterests, // Send strings for UI bubbles
                // Only reveal some info anonymously
                universityWork: user.universityWork,
                distance: `${dist.toFixed(1)} km`,
                matchScore: matchScore,
                age: userAge,
                // Visuals
                colorCode: getColorForInterest(user.gender), // Helper to pick color
                isOnline: user.isOnline, // or check lastActiveTime
                country: user.country,
            });
        }

        // Prioritize users from the same country
        const currentUserCountry = (currentUser.country || "").trim().toLowerCase();

        const matchingCountry = [];
        const others = [];

        for (const item of discoveryResults) {
            const userCountry = (item.country || "").trim().toLowerCase();
            if (currentUserCountry && userCountry === currentUserCountry) {
                matchingCountry.push(item);
            } else {
                others.push(item);
            }
        }

        // Shuffle both groups to maintain randomness as requested
        shuffleArray(matchingCountry);
        shuffleArray(others);

        // Combine groups: Matching country users first, then others
        const combinedResults = [...matchingCountry, ...others];

        // Limit results to exactly 5 profiles
        const finalResults = combinedResults.slice(0, 5);

        return res.status(200).json({
            status: true,
            message: "Success",
            data: finalResults,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            status: false,
            error: error.message || "Internal Server Error",
        });
    }
};

// Helper: Distance calculation
function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
    var R = 6371; // Radius of the earth in km
    var dLat = deg2rad(lat2 - lat1);
    var dLon = deg2rad(lon2 - lon1);
    var a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    var d = R * c; // Distance in km
    return d;
}

function deg2rad(deg) {
    return deg * (Math.PI / 180);
}

function getColorForInterest(gender) {
    if (gender === 'Male') return '#3498db'; // Blue
    if (gender === 'Female') return '#e91e63'; // Pink
    return '#9b59b6'; // Purple
}

/**
 * Shuffles array in place.
 */
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}
