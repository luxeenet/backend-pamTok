// const mongoose = require("mongoose");

// const videoSchema = new mongoose.Schema(
//   {
//     uniqueVideoId: { type: String, unique: true, trim: true, default: "" },
//     caption: { type: String, default: "" },

//     videoTime: { type: Number, min: 0 }, //that value always save in seconds
//     videoUrl: { type: String, default: "" },
//     videoImage: { type: String, default: "" },

//     location: { type: String, default: "" },
//     locationCoordinates: {
//       latitude: { type: String, default: "" },
//       longitude: { type: String, default: "" },
//     },

//     hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
//     songId: { type: mongoose.Schema.Types.ObjectId, ref: "Song", default: null },
//     userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

//     shareCount: { type: Number, default: 0 }, //when user share the video then shareCount increased
//     isFake: { type: Boolean, default: false },
//     isBanned: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// videoSchema.index({ uniqueVideoId: 1 });
// videoSchema.index({ hashTagId: 1 });
// videoSchema.index({ userId: 1 });
// videoSchema.index({ songId: 1 });
// videoSchema.index({ isFake: 1 });
// videoSchema.index({ createdAt: -1 });

// module.exports = mongoose.model("Video", videoSchema);
// const mongoose = require("mongoose");

// const videoSchema = new mongoose.Schema(
//   {
//     uniqueVideoId: { type: String, unique: true, trim: true, default: "" },
//     caption: { type: String, default: "" },

//     videoTime: { type: Number, min: 0 }, // that value always save in seconds

//     // --- MULTI-RESOLUTION URLS ---
//     videoUrl: { type: String, default: "" },       // 480p (Standard)
//     videoUrlMedium: { type: String, default: "" }, // 360p (Medium)
//     videoUrlLow: { type: String, default: "" },    // 240p (Data Saver)
//     // ------------------------------

//     videoImage: { type: String, default: "" },

//     location: { type: String, default: "" },
//     locationCoordinates: {
//       latitude: { type: String, default: "" },
//       longitude: { type: String, default: "" },
//     },

//     hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
//     songId: { type: mongoose.Schema.Types.ObjectId, ref: "Song", default: null },
//     userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

//     shareCount: { type: Number, default: 0 },
//     isFake: { type: Boolean, default: false },
//     isBanned: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// videoSchema.index({ uniqueVideoId: 1 });
// videoSchema.index({ hashTagId: 1 });
// videoSchema.index({ userId: 1 });
// videoSchema.index({ songId: 1 });
// videoSchema.index({ isFake: 1 });
// videoSchema.index({ createdAt: -1 });

// module.exports = mongoose.model("Video", videoSchema);


// const mongoose = require("mongoose");

// const videoSchema = new mongoose.Schema(
//   {
//     uniqueVideoId: { type: String, unique: true, trim: true, default: "" },
//     caption: { type: String, default: "" },

//     videoTime: { type: Number, min: 0 }, // always saved in seconds

//     // --- MULTI-RESOLUTION URLS ---
//     videoUrl: { type: String, default: "" },       // 480p (Standard)
//     videoUrlMedium: { type: String, default: "" }, // 360p (Medium)
//     videoUrlLow: { type: String, default: "" },    // 240p (Data Saver)
//     // ------------------------------

//     videoImage: { type: String, default: "" },

//     location: { type: String, default: "" },
//     locationCoordinates: {
//       latitude: { type: String, default: "" },
//       longitude: { type: String, default: "" },
//     },

//     hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
//     songId: { type: mongoose.Schema.Types.ObjectId, ref: "Song", default: null },
//     userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

//     // --- ENGAGEMENT METRICS (DENORMALIZED) ---
//     viewCount: { type: Number, default: 0 },    
//     likeCount: { type: Number, default: 0 },    // Added: Fast access for algorithm
//     commentCount: { type: Number, default: 0 }, // Added: Fast access for algorithm
//     shareCount: { type: Number, default: 0 },
//     // -----------------------------------------

//     isFake: { type: Boolean, default: false },
//     isBanned: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// // --- INDEXES ---
// videoSchema.index({ uniqueVideoId: 1 });
// videoSchema.index({ hashTagId: 1 });
// videoSchema.index({ userId: 1 });
// videoSchema.index({ songId: 1 });
// videoSchema.index({ isFake: 1 });
// videoSchema.index({ createdAt: -1 });

// // Indexes for the Algorithm to find "Trending" content quickly
// videoSchema.index({ viewCount: -1 }); 
// videoSchema.index({ likeCount: -1 }); 
// videoSchema.index({ commentCount: -1 }); 

// module.exports = mongoose.model("Video", videoSchema);
// const mongoose = require("mongoose");

// const videoSchema = new mongoose.Schema(
//   {
//     uniqueVideoId: { type: String, unique: true, trim: true, default: "" },
//     caption: { type: String, default: "" },

//     videoTime: { type: Number, min: 0 }, // always saved in seconds

//     // --- MULTI-RESOLUTION URLS ---
//     videoUrl: { type: String, default: "" },       // 480p (Standard)
//     videoUrlMedium: { type: String, default: "" }, // 360p (Medium)
//     videoUrlLow: { type: String, default: "" },    // 240p (Data Saver)
//     // ------------------------------

//     videoImage: { type: String, default: "" },

//     location: { type: String, default: "" },
//     locationCoordinates: {
//       latitude: { type: String, default: "" },
//       longitude: { type: String, default: "" },
//     },

//     hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
//     songId: { type: mongoose.Schema.Types.ObjectId, ref: "Song", default: null },
//     userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

//     // --- ENGAGEMENT METRICS (DENORMALIZED) ---
//     viewCount: { type: Number, default: 0 },    
//     likeCount: { type: Number, default: 0 },    // Added: Fast access for algorithm
//     commentCount: { type: Number, default: 0 }, // Added: Fast access for algorithm
//     shareCount: { type: Number, default: 0 },
//     // -----------------------------------------

//     isFake: { type: Boolean, default: false },
//     isBanned: { type: Boolean, default: false },

//     // --- SPONSORED (NEW) ---
//     isSponsered: { type: Boolean, default: false },
//     adLink: { type: String, default: "" },
//     sponseredApproved: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// // --- INDEXES ---
// videoSchema.index({ uniqueVideoId: 1 });
// videoSchema.index({ hashTagId: 1 });
// videoSchema.index({ userId: 1 });
// videoSchema.index({ songId: 1 });
// videoSchema.index({ isFake: 1 });
// videoSchema.index({ createdAt: -1 });

// // Indexes for the Algorithm to find "Trending" content quickly
// videoSchema.index({ viewCount: -1 }); 
// videoSchema.index({ likeCount: -1 }); 
// videoSchema.index({ commentCount: -1 }); 

// module.exports = mongoose.model("Video", videoSchema);

// const mongoose = require("mongoose");

// const videoSchema = new mongoose.Schema(
//   {
//     uniqueVideoId: { type: String, unique: true, trim: true, default: "" },
//     caption: { type: String, default: "" },

//     videoTime: { type: Number, min: 0 }, // always saved in seconds

//     // --- MULTI-RESOLUTION URLS ---
//     videoUrl: { type: String, default: "" },       // 480p (Standard)
//     videoUrlMedium: { type: String, default: "" }, // 360p (Medium)
//     videoUrlLow: { type: String, default: "" },    // 240p (Data Saver)
//     // ------------------------------

//     videoImage: { type: String, default: "" },

//     location: { type: String, default: "" },
//     locationCoordinates: {
//       latitude: { type: String, default: "" },
//       longitude: { type: String, default: "" },
//     },

//     hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
//     songId: { type: mongoose.Schema.Types.ObjectId, ref: "Song", default: null },
//     userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

//     // --- ENGAGEMENT METRICS (DENORMALIZED) ---
//     viewCount: { type: Number, default: 0 },    
//     likeCount: { type: Number, default: 0 },    // Added: Fast access for algorithm
//     commentCount: { type: Number, default: 0 }, // Added: Fast access for algorithm
//     shareCount: { type: Number, default: 0 },
//     // -----------------------------------------

//     isFake: { type: Boolean, default: false },
//     isBanned: { type: Boolean, default: false },

//     // --- SPONSORED (NEW) ---
//     isSponsered: { type: Boolean, default: false },
//     adLink: { type: String, default: "" },
//     sponseredApproved: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// // --- INDEXES ---
// videoSchema.index({ uniqueVideoId: 1 });
// videoSchema.index({ hashTagId: 1 });
// videoSchema.index({ userId: 1 });
// videoSchema.index({ songId: 1 });
// videoSchema.index({ isFake: 1 });
// videoSchema.index({ createdAt: -1 });

// // Indexes for the Algorithm to find "Trending" content quickly
// videoSchema.index({ viewCount: -1 }); 
// videoSchema.index({ likeCount: -1 }); 
// videoSchema.index({ commentCount: -1 }); 

// module.exports = mongoose.model("Video", videoSchema);

// const mongoose = require("mongoose");
// const { formatCount } = require("../util/formatCount");

// const videoSchema = new mongoose.Schema(
//   {
//     uniqueVideoId: { type: String, unique: true, trim: true, default: "" },
//     caption: { type: String, default: "" },

//     videoTime: { type: Number, min: 0 }, // always saved in seconds

//     // --- MULTI-RESOLUTION URLS ---
//     videoUrl: { type: String, default: "" },       // 480p (Standard)
//     videoUrlMedium: { type: String, default: "" }, // 360p (Medium)
//     videoUrlLow: { type: String, default: "" },    // 240p (Data Saver)
//     // ------------------------------

//     videoImage: { type: String, default: "" },

//     location: { type: String, default: "" },
//     locationCoordinates: {
//       latitude: { type: String, default: "" },
//       longitude: { type: String, default: "" },
//     },

//     hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
//     songId: { type: mongoose.Schema.Types.ObjectId, ref: "Song", default: null },
//     userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

//     // --- ENGAGEMENT METRICS (DENORMALIZED) ---
//     viewCount: { type: Number, default: 0 },    
//     likeCount: { type: Number, default: 0 },    // Added: Fast access for algorithm
//     commentCount: { type: Number, default: 0 }, // Added: Fast access for algorithm
//     shareCount: { type: Number, default: 0 },
//     // -----------------------------------------

//     isFake: { type: Boolean, default: false },
//     isBanned: { type: Boolean, default: false },

//     // --- SPONSORED (NEW) ---
//     isSponsered: { type: Boolean, default: false },
//     adLink: { type: String, default: "" },
//     sponseredApproved: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//     toJSON: { virtuals: true },
//     toObject: { virtuals: true },
//   }
// );

// videoSchema.virtual("formattedViewCount").get(function () {
//   return formatCount(this.viewCount);
// });

// // --- INDEXES ---
// videoSchema.index({ uniqueVideoId: 1 });
// videoSchema.index({ hashTagId: 1 });
// videoSchema.index({ userId: 1 });
// videoSchema.index({ songId: 1 });
// videoSchema.index({ isFake: 1 });
// videoSchema.index({ createdAt: -1 });

// // Indexes for the Algorithm to find "Trending" content quickly
// videoSchema.index({ viewCount: -1 }); 
// videoSchema.index({ likeCount: -1 }); 
// videoSchema.index({ commentCount: -1 }); 

// module.exports = mongoose.model("Video", videoSchema);

const mongoose = require("mongoose");
const { formatCount } = require("../util/formatCount");

const videoSchema = new mongoose.Schema(
  {
    uniqueVideoId: { type: String, unique: true, trim: true, default: "" },
    caption: { type: String, default: "" },

    videoTime: { type: Number, min: 0 }, // always saved in seconds

    // --- MULTI-RESOLUTION URLS ---
    videoUrl720p: { type: String, default: "" },   // 720p (High Speed - NEW)
    videoUrl: { type: String, default: "" },       // 480p (Standard)
    videoUrlMedium: { type: String, default: "" }, // 360p (Medium)
    videoUrlLow: { type: String, default: "" },    // 240p (Data Saver)

    // --- IMAGE REEL (NEW) ---
    images: [{ type: String, default: [] }],
    type: { type: String, enum: ["video", "image_carousel", "post"], default: "video" },
    // ------------------------------

    videoImage: { type: String, default: "" },

    location: { type: String, default: "" },
    locationCoordinates: {
      latitude: { type: String, default: "" },
      longitude: { type: String, default: "" },
    },

    hashTagId: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
    songId: { type: mongoose.Schema.Types.ObjectId, ref: "Song", default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    // --- ENGAGEMENT METRICS (DENORMALIZED) ---
    viewCount: { type: Number, default: 0 },
    likeCount: { type: Number, default: 0 },    // Added: Fast access for algorithm
    commentCount: { type: Number, default: 0 }, // Added: Fast access for algorithm
    shareCount: { type: Number, default: 0 },
    formattedViewCount: { type: String, default: "0" },
    // -----------------------------------------

    isFake: { type: Boolean, default: false },
    isBanned: { type: Boolean, default: false },

    // --- SPONSORED (NEW) ---
    isSponsered: { type: Boolean, default: false },
    adLink: { type: String, default: "" },
    sponseredApproved: { type: Boolean, default: false },

    // --- MENTIONS ---
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", default: [] }],

    // --- AI CLASSIFICATION (NEW) ---
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "InterestCategory", default: null },
    autoClassified: { type: Boolean, default: false },

    // --- ADSENSE 2.0 ---
    isAd: { type: Boolean, default: false },
    adStatus: { type: String, enum: ["pending", "verified", "rejected", ""], default: "" }, // empty for non-ads
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "AdCampaign", default: null },

    // --- REEL BATTLE (NEW) ---
    isReelBattle: { type: Boolean, default: false },
    battleType: { type: String, enum: ["open", "1v1", ""], default: "" },
    battleStatus: { type: String, enum: ["waiting", "active", "ended", "ignored", ""], default: "" },
    battleEndTime: { type: Date, default: null },
    battleDurationHours: { type: Number, default: 24 },
    wagerCoins: { type: Number, default: 0 },

    challengerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    challengerVideoUrl: { type: String, default: "" },
    challengerVideoUrlMedium: { type: String, default: "" },
    challengerVideoUrlLow: { type: String, default: "" },
    challengerVideoImage: { type: String, default: "" },
    challengerCaption: { type: String, default: "" },

    creatorVotes: { type: Number, default: 0 },
    challengerVotes: { type: Number, default: 0 },

    // --- BATTLE POWER-UPS ---
    shieldEndTime: { type: Date, default: null },
    shieldUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    doubleDamageEndTime: { type: Date, default: null },
    doubleDamageUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    // --- ADMIN CONTROLS ---
    showInFeed: { type: Boolean, default: true },

    // --- MILESTONE TRACKING ---
    lastViewMilestone: { type: Number, default: 0 },

    // --- SOUND REUSE (NEW) ---
    isOriginalSound: { type: Boolean, default: true },
    originalVideoId: { type: mongoose.Schema.Types.ObjectId, ref: "Video", default: null },
    soundReusable: { type: Boolean, default: true },

    // --- RICH METADATA (NEW) ---
    hashtags: [{ type: mongoose.Schema.Types.ObjectId, ref: "HashTag", default: [] }],
    linkMetadata: {
      title: { type: String, default: "" },
      image: { type: String, default: "" },
      description: { type: String, default: "" },
      url: { type: String, default: "" },
    },
    isProcessing: { type: Boolean, default: false },
    hlsEncryptionKey: { type: String, default: "" },
    challengerHlsEncryptionKey: { type: String, default: "" },

    // --- AGORA LIVE BATTLE FIELDS ---
    isLiveBattle: { type: Boolean, default: false },
    liveChannelName: { type: String, default: "" },
    creatorAgoraToken: { type: String, default: "" },
    challengerAgoraToken: { type: String, default: "" },
    creatorLiveHistoryId: { type: mongoose.Schema.Types.ObjectId, ref: "LiveHistory", default: null },
    challengerLiveHistoryId: { type: mongoose.Schema.Types.ObjectId, ref: "LiveHistory", default: null },

    // --- PLAYLIST & MONETIZATION (NEW) ---
    playlistId: { type: mongoose.Schema.Types.ObjectId, ref: "Playlist", default: null },
    playlistOrder: { type: Number, default: 0 },
    coins: { type: Number, default: 0 },
    isReel: { type: Boolean, default: true }, // Whether the content is a Reel (Vertical) or Normal Video (Horizontal/Playlist)
    
    // --- ASSET DIMENSIONS / METADATA ---
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    aspectRatio: { type: Number, default: 0 },
    poll: {
      question: { type: String, default: "" },
      options: [
        {
          optionText: { type: String, required: true },
          votes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", default: [] }]
        }
      ]
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

videoSchema.virtual("remainingSeconds").get(function () {
  if (!this.battleEndTime) return 0;
  return Math.max(0, Math.floor((this.battleEndTime - Date.now()) / 1000));
});

// --- INDEXES ---
videoSchema.index({ uniqueVideoId: 1 });
videoSchema.index({ hashTagId: 1 });
videoSchema.index({ userId: 1 });
videoSchema.index({ songId: 1 });
videoSchema.index({ isFake: 1 });
videoSchema.index({ createdAt: -1 });

// Indexes for the Algorithm to find "Trending" content quickly
videoSchema.index({ viewCount: -1 });
videoSchema.index({ likeCount: -1 });
videoSchema.index({ commentCount: -1 });
videoSchema.index({ originalVideoId: 1 });
videoSchema.index({ playlistId: 1 });

// --- COMPOUND INDEXES FOR FEED OPTIMIZATION ---
// These compound indexes dramatically speed up the getAllVideos query
videoSchema.index({ isProcessing: 1, isBanned: 1, isFake: 1, showInFeed: 1, createdAt: -1 }); // Main feed query updated
videoSchema.index({ isProcessing: 1, isBanned: 1, userId: 1, showInFeed: 1 }); // Excluding user's own videos
videoSchema.index({ isProcessing: 1, isAd: 1, isBanned: 1, userId: 1, showInFeed: 1 }); // Ad filtering
videoSchema.index({ isProcessing: 1, isReelBattle: 1, isBanned: 1, showInFeed: 1 }); // ReelBattle filtering

module.exports = mongoose.model("Video", videoSchema);