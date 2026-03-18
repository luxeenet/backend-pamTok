const mongoose = require("mongoose");

const interestCategorySchema = new mongoose.Schema(
    {
        name: { type: String, default: "" },
        image: { type: String, default: "" },
        keywords: [{ type: String }], // Related terms for AI classification
        isActive: { type: Boolean, default: true },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

interestCategorySchema.index({ name: 1 });
interestCategorySchema.index({ isActive: 1 });

module.exports = mongoose.model("InterestCategory", interestCategorySchema);
