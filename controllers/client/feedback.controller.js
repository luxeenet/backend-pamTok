const Feedback = require("../../models/feedback.model");
const User = require("../../models/user.model");

// Create feedback (Client)
exports.createFeedback = async (req, res) => {
    try {
        const userId = req.body.userId || req.query.userId;
        if (!userId) {
            return res.status(401).json({ status: false, message: "Unauthorized! User ID is required." });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(401).json({ status: false, message: "Unauthorized! User not found." });
        }

        const { rating, feedback, image } = req.body;

        const newFeedback = new Feedback({
            userId: user._id,
            rating: rating || 0,
            feedback: feedback || "",
            image: image || "",
        });

        await newFeedback.save();

        return res.status(200).json({
            status: true,
            message: "Feedback submitted successfully!",
            feedback: newFeedback,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};
