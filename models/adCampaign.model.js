const mongoose = require("mongoose");

const adCampaignSchema = new mongoose.Schema(
    {
        videoId: { type: mongoose.Schema.Types.ObjectId, ref: "Video", default: null },
        postId: { type: mongoose.Schema.Types.ObjectId, ref: "Post", default: null },
        advertiserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

        // Targeting
        targetCountries: { type: [String], default: [] }, // e.g. ["Tanzania", "Kenya"]
        targetGenders: { type: [String], default: [] }, // e.g. ["Male", "Female"]
        targetInterests: [{ type: mongoose.Schema.Types.ObjectId, ref: "InterestCategory", default: [] }],

        // Budget & Delivery
        totalBudgetViews: { type: Number, required: true },
        deliveredViews: { type: Number, default: 0 },
        clickCount: { type: Number, default: 0 },

        // Customization
        ctaLabel: { type: String, default: "Learn More" }, // e.g., "Shop Now", "Sign Up"
        ctaLink: { type: String, required: true },
        ctaButtonStyle: { type: String, default: "primary" }, // e.g., "primary", "secondary", "outline"

        status: {
            type: String,
            enum: ["pending", "active", "paused", "completed"],
            default: "pending",
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

adCampaignSchema.index({ advertiserId: 1 });
adCampaignSchema.index({ status: 1 });
adCampaignSchema.index({ targetCountries: 1 });

module.exports = mongoose.model("AdCampaign", adCampaignSchema);
