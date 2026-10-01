const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        rating: { type: Number, default: 0 }, // 1 to 5 stars
        feedback: { type: String, default: "" },
        image: { type: String, default: "" },
        status: { type: Number, enum: [1, 2], default: 1 }, // 1.Pending 2.Solved/Reviewed
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

feedbackSchema.index({ createdAt: -1 });
feedbackSchema.index({ userId: 1 });
feedbackSchema.index({ status: 1 });

module.exports = mongoose.model("Feedback", feedbackSchema);
