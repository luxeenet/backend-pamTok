// const { LOGIN_TYPE } = require("../types/constant");

// const mongoose = require("mongoose");

// const userSchema = new mongoose.Schema(
//   {
//     name: { type: String, default: "Andraw Ainsley" },
//     userName: { type: String, default: "@Andraw Ainsley" },
//     image: { type: String, default: "storage/male.png" },
//     gender: { type: String, default: "Female" },
//     bio: { type: String, default: "" },
//     age: { type: Number, default: 18 },

//     countryFlagImage: { type: String, default: "" },
//     country: { type: String, default: "" },
//     ipAddress: { type: String, default: "" },

//     coin: { type: Number, default: 0 },
//     receivedCoin: { type: Number, default: 0 }, //receied coin when gift received through live and video
//     purchasedCoin: { type: Number, default: 0 },
//     receivedGift: { type: Number, default: 0 },

//     totalWithdrawalCoin: { type: Number, default: 0 },
//     totalWithdrawalAmount: { type: Number, default: 0 },

//     uniqueId: { type: String, unique: true, default: "" },
//     email: { type: String, default: "ShortieUser123@gmail.com" },
//     mobileNumber: { type: String, default: "" },
//     loginType: { type: Number, enum: LOGIN_TYPE }, //1.mobileNumber 2.google 3.quick(identity)
//     identity: { type: String, default: "" },
//     fcmToken: { type: String, default: null },
//     date: { type: String, default: "" },
//     lastlogin: { type: String, default: "" },

//     isLive: { type: Boolean, default: false },
//     liveHistoryId: { type: mongoose.Schema.Types.ObjectId, ref: "LiveHistory", default: null },

//     isBlock: { type: Boolean, default: false },
//     isOnline: { type: Boolean, default: false },
//     isFake: { type: Boolean, default: false },
//     isVerified: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// userSchema.index({ isBlock: 1 });
// userSchema.index({ isFake: 1 });
// userSchema.index({ createdAt: -1 });

// module.exports = mongoose.model("User", userSchema);
// const { LOGIN_TYPE } = require("../types/constant");
// const mongoose = require("mongoose");

// const userSchema = new mongoose.Schema(
//   {
//     name: { type: String, default: "mwajuma hassan" },
//     userName: { type: String, default: "@mwajuma" },
//     image: { type: String, default: "storage/male.png" },
//     gender: { type: String, default: "Female" },
//     bio: { type: String, default: "" },
//     age: { type: Number, default: 18 },

//     countryFlagImage: { type: String, default: "" },
//     country: { type: String, default: "" },
//     ipAddress: { type: String, default: "" },

//     // --- WALLET & ECONOMY ---
//     coin: { type: Number, default: 0 },
//     receivedCoin: { type: Number, default: 0 },
//     purchasedCoin: { type: Number, default: 0 },
//     receivedGift: { type: Number, default: 0 },
//     totalWithdrawalCoin: { type: Number, default: 0 },
//     totalWithdrawalAmount: { type: Number, default: 0 },

//     // --- ALGORITHM & SOCIAL (NEW) ---
//     followers: { type: Number, default: 0 }, // Total people following this user
//     following: { type: Number, default: 0 }, // Total people this user follows
//     interests: [
//       {
//         hashTagId: { type: mongoose.Schema.Types.ObjectId, ref: "HashTag" },
//         score: { type: Number, default: 0 } // Algorithm weight for this category
//       }
//     ],
//     // --------------------------------

//     uniqueId: { type: String, unique: true, default: "" },
//     email: { type: String, default: "pamtokuser@gmail.com" },
//     mobileNumber: { type: String, default: "" },
//     loginType: { type: Number, enum: LOGIN_TYPE }, 
//     identity: { type: String, default: "" },
//     fcmToken: { type: String, default: null },
//     date: { type: String, default: "" },
//     lastlogin: { type: String, default: "" },

//     isLive: { type: Boolean, default: false },
//     liveHistoryId: { type: mongoose.Schema.Types.ObjectId, ref: "LiveHistory", default: null },

//     isBlock: { type: Boolean, default: false },
//     isOnline: { type: Boolean, default: false },
//     isFake: { type: Boolean, default: false },
//     isVerified: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// // --- INDEXES ---
// userSchema.index({ isBlock: 1 });
// userSchema.index({ isFake: 1 });
// userSchema.index({ createdAt: -1 });
// userSchema.index({ "interests.hashTagId": 1 }); // Fast hashtag matching for algorithm
// userSchema.index({ followers: -1 }); // Fast ranking for "Top Creators"

// module.exports = mongoose.model("User", userSchema);

// const { LOGIN_TYPE } = require("../types/constant");
// const mongoose = require("mongoose");

// const userSchema = new mongoose.Schema(
//   {
//     name: { type: String, default: "mwajuma hassan" },
//     userName: { type: String, default: "@mwajuma" },
//     image: { type: String, default: "storage/male.png" },
//     gender: { type: String, default: "Female" },
//     bio: { type: String, default: "" },
//     age: { type: Number, default: 18 },

//     countryFlagImage: { type: String, default: "" },
//     country: { type: String, default: "" },
//     ipAddress: { type: String, default: "" },

//     // --- WALLET & ECONOMY ---
//     coin: { type: Number, default: 0 },
//     receivedCoin: { type: Number, default: 0 },
//     purchasedCoin: { type: Number, default: 0 },
//     receivedGift: { type: Number, default: 0 },
//     totalWithdrawalCoin: { type: Number, default: 0 },
//     totalWithdrawalAmount: { type: Number, default: 0 },

//     // --- ALGORITHM & SOCIAL (NEW) ---
//     followers: { type: Number, default: 0 }, // Total people following this user
//     following: { type: Number, default: 0 }, // Total people this user follows
//     interests: [
//       {
//         hashTagId: { type: mongoose.Schema.Types.ObjectId, ref: "HashTag" },
//         score: { type: Number, default: 0 } // Algorithm weight for this category
//       }
//     ],
//     totalViews: { type: Number, default: 0 },
//     // --------------------------------

//     uniqueId: { type: String, unique: true, default: "" },
//     email: { type: String, default: "pamtokuser@gmail.com" },
//     mobileNumber: { type: String, default: "" },
//     loginType: { type: Number, enum: LOGIN_TYPE }, 
//     identity: { type: String, default: "" },
//     fcmToken: { type: String, default: null },
//     date: { type: String, default: "" },
//     lastlogin: { type: String, default: "" },

//     isLive: { type: Boolean, default: false },
//     liveHistoryId: { type: mongoose.Schema.Types.ObjectId, ref: "LiveHistory", default: null },

//     isBlock: { type: Boolean, default: false },
//     isOnline: { type: Boolean, default: false },
//     isFake: { type: Boolean, default: false },
//     isVerified: { type: Boolean, default: false },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// // --- INDEXES ---
// userSchema.index({ isBlock: 1 });
// userSchema.index({ isFake: 1 });
// userSchema.index({ createdAt: -1 });
// userSchema.index({ "interests.hashTagId": 1 }); // Fast hashtag matching for algorithm
// userSchema.index({ followers: -1 }); // Fast ranking for "Top Creators"

// module.exports = mongoose.model("User", userSchema);
const { LOGIN_TYPE } = require("../types/constant");
const mongoose = require("mongoose");
const { formatCount } = require("../util/formatCount");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, default: "mwajuma hassan" },
    userName: { type: String, default: "@mwajuma" },
    image: { type: String, default: "storage/male.png" },
    coverImage: { type: String, default: "" },
    gender: { type: String, default: "Female" },
    bio: { type: String, default: "" },
    age: { type: Number, default: 18 },

    countryFlagImage: { type: String, default: "" },
    country: { type: String, default: "" },
    ipAddress: { type: String, default: "" },

    // --- WALLET & ECONOMY ---
    coin: { type: Number, default: 0 },
    receivedCoin: { type: Number, default: 0 },
    purchasedCoin: { type: Number, default: 0 },
    receivedGift: { type: Number, default: 0 },
    totalWithdrawalCoin: { type: Number, default: 0 },
    totalWithdrawalAmount: { type: Number, default: 0 },
    adRevenue: { type: Number, default: 0 },


    // --- ALGORITHM & SOCIAL (NEW) ---
    followers: { type: Number, default: 0 }, // Total people following this user
    following: { type: Number, default: 0 }, // Total people this user follows
    interests: [
      {
        hashTagId: { type: mongoose.Schema.Types.ObjectId, ref: "HashTag" },
        score: { type: Number, default: 0 } // Algorithm weight for this category
      }
    ],
    totalViews: { type: Number, default: 0 },
    formattedTotalViews: { type: String, default: "0" },

    totalLiveViews: { type: Number, default: 0 },
    totalLiveHearts: { type: Number, default: 0 },
    totalLiveComments: { type: Number, default: 0 },
    // --------------------------------

    uniqueId: { type: String, unique: true, default: "" },
    email: { type: String, default: "pamtokuser@gmail.com" },
    mobileNumber: { type: String, default: "" },
    loginType: { type: Number, enum: Object.values(LOGIN_TYPE) },
    // SECURITY: For loginType 3 (Firebase Email Auth), identity stores Firebase UID (not device ID)
    // Firebase UID is a cryptographically secure identifier provided by Firebase Authentication
    identity: { type: String, default: "" },
    fcmToken: { type: String, default: null },
    date: { type: String, default: "" },
    lastlogin: { type: String, default: "" },

    isLive: { type: Boolean, default: false },
    liveHistoryId: { type: mongoose.Schema.Types.ObjectId, ref: "LiveHistory", default: null },

    isBlock: { type: Boolean, default: false },
    isOnline: { type: Boolean, default: false },
    isFake: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },

    password: { type: String },
    isFirstTime: { type: Boolean, default: true },
    linkedDevices: { type: [String], default: [] },
    recoveryKey: { type: String },

    // --- MAGIC SCAN 2.0 ---
    location: {
      type: { type: String, default: "Point" },
      coordinates: { type: [Number], default: [0, 0] }, // [longitude, latitude]
    },
    lastActiveTime: { type: Date, default: null },
    isMagicScanVisible: { type: Boolean, default: true },
    moreInterests: { type: [String], default: [] }, // Detailed hobbies e.g. ["Chess", "FIFA"]
    universityWork: { type: String, default: "" }, // University or Workplace
    magicScanSetup: { type: Boolean, default: false }, // Has user completed specific onboarding?
    // ----------------------

    // --- VIDEO QUALITY PREFERENCE ---
    force720pHD: { type: Boolean, default: false }, // Force 720p HD quality for videos
    // --------------------------------

    // --- AD PERMISSIONS (NEW) ---
    canPostAd: { type: Boolean, default: false },
    isAdFree: { type: Boolean, default: false },
    // ----------------------------

    // --- RTMP STREAMING ---
    streamKey: { type: String, default: "" },

    // --- CHAT MONETIZATION ---
    chatUnlockPrice: { type: Number, default: 0 },
    chatMessageLimit: { type: Number, default: 0 },
    chatUnlockDuration: { type: Number, default: 0 }, // Duration in hours (0 = permanent)

    // --- SOCIAL LINKS ---
    socialLinks: {
      whatsapp: { type: String, default: "" },
      website: { type: String, default: "" },
      youtube: { type: String, default: "" },
      instagram: { type: String, default: "" },
      tiktok: { type: String, default: "" },
      facebook: { type: String, default: "" },
      twitter: { type: String, default: "" },
      linkedin: { type: String, default: "" },
      snapchat: { type: String, default: "" },
      pinterest: { type: String, default: "" },
      reddit: { type: String, default: "" },
      telegram: { type: String, default: "" },
      discord: { type: String, default: "" },
      twitch: { type: String, default: "" },
      spotify: { type: String, default: "" },
      appleMusic: { type: String, default: "" },
      soundCloud: { type: String, default: "" },
      behance: { type: String, default: "" },
      dribbble: { type: String, default: "" },
      github: { type: String, default: "" },
      medium: { type: String, default: "" },
      threads: { type: String, default: "" },
      patreon: { type: String, default: "" },
      buyMeACoffee: { type: String, default: "" },
      onlyFans: { type: String, default: "" },
    },

    // --- FEED PREFERENCE ---
    // "reels" = LightReel page, "home" = Home/Playlist page
    feedPreference: { type: String, enum: ["reels", "home"], default: null },
    feedTimeReels:  { type: Number, default: 0 }, // accumulated seconds on reels tab
    feedTimeHome:   { type: Number, default: 0 }, // accumulated seconds on home tab
    // ----------------------
     // --- REFERRAL PROGRAM ---
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    // ------------------------
    // --- CREATOR BATTLE PROGRESSION ---
    battlesWon:   { type: Number, default: 0 },
    battlesLost:  { type: Number, default: 0 },
    battleXp:     { type: Number, default: 0 },
    battleLevel:  { type: Number, default: 1 },
    battleBadges: [{ type: String, default: [] }],
    // ----------------------------------
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// userSchema.virtual("formattedTotalViews").get(function () {
//   return formatCount(this.totalViews);
// });

// --- INDEXES ---
userSchema.index({ isBlock: 1 });
userSchema.index({ isFake: 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ "interests.hashTagId": 1 }); // Fast hashtag matching for algorithm
userSchema.index({ followers: -1 }); // Fast ranking for "Top Creators"
// SECURITY: Compound index for secure Firebase UID lookups (loginType 3)
userSchema.index({ identity: 1, loginType: 1 }); // Fast and secure user lookup by Firebase UID
userSchema.index({ location: "2dsphere" }); // Magic Scan Proximity Search

module.exports = mongoose.model("User", userSchema);