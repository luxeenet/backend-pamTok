const mongoose = require("mongoose");

const settingSchema = new mongoose.Schema(
  {
    googlePlaySwitch: { type: Boolean, default: false },

    stripeSwitch: { type: Boolean, default: false },
    stripePublishableKey: { type: String, default: "STRIPE PUBLISHABLE KEY" },
    stripeSecretKey: { type: String, default: "STRIPE SECRET KEY" },

    razorPaySwitch: { type: Boolean, default: false },
    razorPayId: { type: String, default: "RAZOR PAY ID" },
    razorSecretKey: { type: String, default: "RAZOR SECRET KEY" },

    flutterWaveId: { type: String, default: "FLUTTER WAVE ID" },
    flutterWaveSwitch: { type: Boolean, default: false },

    privacyPolicyLink: { type: String, default: "PRIVACY POLICY LINK" },
    termsOfUsePolicyLink: { type: String, default: "TERMS OF USE POLICY LINK" },

    zegoAppId: { type: String, default: "ZEGO APP ID" },
    zegoAppSignIn: { type: String, default: "ZEGO APP SIGN IN" },

    snippeSwitch: { type: Boolean, default: false },
    snippeApiKey: { type: String, default: "SNIPPE API KEY" },
    snippeWebhookSigningKey: { type: String, default: "SNIPPE WEBHOOK SIGNING KEY" },

    paymentGateway: { type: Array, default: [] },
    isFakeData: { type: Boolean, default: false },

    durationOfShorts: { type: Number, default: 0 }, //that value always save in seconds
    durationOfVideo: { type: Number, default: 1800 }, //that value always save in seconds
    minCoinForCashOut: { type: Number, default: 0 }, //min coin requried for convert coin to default currency i.e., 1000 coin = 1 $
    loginBonus: { type: Number, default: 5000 },

    minWithdrawalRequestedCoin: { type: Number, default: 0 },
    currency: {
      name: { type: String, default: "", unique: true },
      symbol: { type: String, default: "", unique: true },
      countryCode: { type: String, default: "" },
      currencyCode: { type: String, default: "" },
      isDefault: { type: Boolean, default: false },
    }, //default currency

    privateKey: { type: Object, default: {} }, //firebase.json handle notification

    //video banned setting
    videoBanned: { type: Array, default: [] },
    sightengineUser: { type: String, default: "API USER" },
    sightengineSecret: { type: String, default: "API SECRET" },

    //shorts effect setting
    isEffectActive: { type: Boolean, default: false },
    androidLicenseKey: { type: String, default: "LICENSE KEY" },
    iosLicenseKey: { type: String, default: "LICENSE KEY" },

    watermarkType: { type: Number, enum: [1, 2] }, //1.active 2.inactive
    isWatermarkOn: { type: Boolean, default: false },
    watermarkIcon: { type: String, default: "" },

    // Deep Link Settings
    deepLinkBaseUrl: { type: String, default: "https://pamtok.com" },
    androidPackageName: { type: String, default: "com.pamtok.app" },
    appleAppId: { type: String, default: "000000000" },

    withdrawalRatioCoin: { type: Number, default: 0 },
    withdrawalRatioAmount: { type: Number, default: 0 },

    // TURN Server Settings
    turnSecretKey: { type: String, default: "" },
    turnServerIp: { type: String, default: "" },

    // Banner Settings
    googlePlayLink: { type: String, default: "https://play.google.com/store/apps/details?id=com.pamtok.app" },
    isExperimentalBannerActive: { type: Boolean, default: true },

    // AdSense 2.0 Settings
    adCostPer1000Views: { type: Number, default: 10 },
    adCreatorRevenuePer1000Views: { type: Number, default: 5 },

    // Advanced AdMob Settings
    admobSwitchAndroid: { type: Boolean, default: false },
    admobSwitchIos: { type: Boolean, default: false },
    admobPriority: { type: Number, default: 50 }, // 0-100, higher = higher priority than internal ads

    admobIntervalVideos: { type: Number, default: 5 },
    admobIntervalPosts: { type: Number, default: 10 },
    admobIntervalStochasticRange: { type: Number, default: 2 },
    admobMinOrganicBeforeFirstAd: { type: Number, default: 3 },
    admobMaxAdsPerSession: { type: Number, default: 20 },

    nativeAdUnitIdAndroid: { type: String, default: "" },
    nativeAdUnitIdIos: { type: String, default: "" },
    interstitialAdUnitIdAndroid: { type: String, default: "" },
    interstitialAdUnitIdIos: { type: String, default: "" },
    rewardedAdUnitIdAndroid: { type: String, default: "" },
    rewardedAdUnitIdIos: { type: String, default: "" },
    bannerAdUnitIdAndroid: { type: String, default: "" },
    bannerAdUnitIdIos: { type: String, default: "" },

    rewardedAdCoinBonus: { type: Number, default: 10 },
    admobInternalPercentage: { type: Number, default: 80 },
    admobExcludedCountries: { type: [String], default: [] },

    // Remote Ad Control (New)
    adsEnabled: { type: Boolean, default: true },
    internalAdsEnabled: { type: Boolean, default: true },
    preloadDepth: { type: Number, default: 3 },
    autoPlayEnabled: { type: Boolean, default: true },
    viewTrackingThreshold: { type: Number, default: 2 },
  },


  {
    timestamps: true,
    versionKey: false,
  }
);

settingSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Setting", settingSchema);
