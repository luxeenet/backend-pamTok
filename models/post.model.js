const mongoose = require("mongoose");

const postSchema = new mongoose.Schema(
  {
    uniquePostId: { type: String, unique: true, trim: true, default: "" },
    caption: { type: String, default: "" },
    mainPostImage: { type: String, default: "" },
    postImage: { type: Array, default: [] },

    location: { type: String, default: "" },
    locationCoordinates: {
      latitude: { type: String, default: "" },
      longitude: { type: String, default: "" },
    },

    hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    shareCount: { type: Number, default: 0 }, //when user share the post then shareCount increased
    viewCount: { type: Number, default: 0 },
    isFake: { type: Boolean, default: false },

    // --- AI CLASSIFICATION (NEW) ---
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "InterestCategory", default: null },
    autoClassified: { type: Boolean, default: false },

    // --- ADSENSE 2.0 ---
    isAd: { type: Boolean, default: false },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "AdCampaign", default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

postSchema.index({ uniquePostId: 1 });
postSchema.index({ userId: 1 });
postSchema.index({ hashTagId: 1 });
postSchema.index({ isFake: 1 });
postSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Post", postSchema);
