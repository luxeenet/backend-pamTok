const Feedback = require("../../models/feedback.model");

// Get feedback list for admin
exports.getFeedbacks = async (req, res) => {
    try {
        const start = parseInt(req.query.start) || 0;
        const limit = parseInt(req.query.limit) || 10;

        const feedbacks = await Feedback.find()
            .populate("userId", "name username image")
            .sort({ createdAt: -1 })
            .skip(start)
            .limit(limit);

        const total = await Feedback.countDocuments();

        return res.status(200).json({
            status: true,
            message: "Feedbacks fetched successfully!",
            total,
            feedbacks,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Update feedback status
exports.updateStatus = async (req, res) => {
    try {
        const feedback = await Feedback.findById(req.params.id);
        if (!feedback) {
            return res.status(404).json({ status: false, message: "Feedback not found!" });
        }

        feedback.status = feedback.status === 1 ? 2 : 1;
        await feedback.save();

        return res.status(200).json({
            status: true,
            message: "Feedback status updated successfully!",
            feedback,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

// Delete feedback
exports.deleteFeedback = async (req, res) => {
    try {
        const feedback = await Feedback.findByIdAndDelete(req.params.id);
        if (!feedback) {
            return res.status(404).json({ status: false, message: "Feedback not found!" });
        }

        return res.status(200).json({
            status: true,
            message: "Feedback deleted successfully!",
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};
