const Setting = require("../../models/setting.model");
const fs = require("fs");
const updateSettingFile = require("../../util/updateSettingFile");

// Storage Service
const storageService = require("../../services/storage/StorageService");

//create setting
exports.createSetting = async (req, res, next) => {
  try {
    if (!req.body) {
      return res.status(200).json({ status: false, message: "oops ! Invalid details." });
    }

    const setting = new Setting();
    setting.privacyPolicyLink = req.body.privacyPolicyLink;
    await setting.save();

    return res.status(200).json({ status: true, message: "Success", data: setting });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Sever Error" });
  }
};

//update Setting
exports.updateSetting = async (req, res) => {
  try {
    if (!req.query.settingId) {
      return res.status(200).json({ status: false, message: "SettingId mumst be requried." });
    }

    const setting = await Setting.findById(req.query.settingId);
    if (!setting) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    setting.sightengineUser = req.body.sightengineUser ? req.body.sightengineUser : setting.sightengineUser;
    setting.sightengineSecret = req.body.sightengineSecret ? req.body.sightengineSecret : setting.sightengineSecret;
    setting.androidLicenseKey = req.body.androidLicenseKey ? req.body.androidLicenseKey : setting.androidLicenseKey;
    setting.iosLicenseKey = req.body.iosLicenseKey ? req.body.iosLicenseKey : setting.iosLicenseKey;
    setting.privacyPolicyLink = req.body.privacyPolicyLink ? req.body.privacyPolicyLink : setting.privacyPolicyLink;
    setting.termsOfUsePolicyLink = req.body.termsOfUsePolicyLink ? req.body.termsOfUsePolicyLink : setting.termsOfUsePolicyLink;
    setting.zegoAppId = req.body.zegoAppId ? req.body.zegoAppId : setting.zegoAppId;
    setting.zegoAppSignIn = req.body.zegoAppSignIn ? req.body.zegoAppSignIn : setting.zegoAppSignIn;
    setting.stripePublishableKey = req.body.stripePublishableKey ? req.body.stripePublishableKey : setting.stripePublishableKey;
    setting.stripeSecretKey = req.body.stripeSecretKey ? req.body.stripeSecretKey : setting.stripeSecretKey;
    setting.razorPayId = req.body.razorPayId ? req.body.razorPayId : setting.razorPayId;
    setting.razorSecretKey = req.body.razorSecretKey ? req.body.razorSecretKey : setting.razorSecretKey;
    setting.flutterWaveId = req.body.flutterWaveId ? req.body.flutterWaveId : setting.flutterWaveId;
    setting.snippeApiKey = req.body.snippeApiKey ? req.body.snippeApiKey : setting.snippeApiKey;
    setting.snippeWebhookSigningKey = req.body.snippeWebhookSigningKey ? req.body.snippeWebhookSigningKey : setting.snippeWebhookSigningKey;

    setting.deepLinkBaseUrl = req.body.deepLinkBaseUrl ? req.body.deepLinkBaseUrl : setting.deepLinkBaseUrl;
    setting.androidPackageName = req.body.androidPackageName ? req.body.androidPackageName : setting.androidPackageName;
    setting.appleAppId = req.body.appleAppId ? req.body.appleAppId : setting.appleAppId;

    setting.durationOfShorts = parseInt(req.body.durationOfShorts) ? parseInt(req.body.durationOfShorts) : setting.durationOfShorts;
    setting.durationOfVideo = parseInt(req.body.durationOfVideo) ? parseInt(req.body.durationOfVideo) : setting.durationOfVideo;
    setting.minCoinForCashOut = req.body.minCoinForCashOut ? parseInt(req.body.minCoinForCashOut) : setting.minCoinForCashOut;
    setting.loginBonus = req.body.loginBonus ? parseInt(req.body.loginBonus) : setting.loginBonus;
    setting.minWithdrawalRequestedCoin = req.body.minWithdrawalRequestedCoin ? parseInt(req.body.minWithdrawalRequestedCoin) : setting.minWithdrawalRequestedCoin;

    setting.withdrawalRatioCoin = req.body.withdrawalRatioCoin ? parseInt(req.body.withdrawalRatioCoin) : setting.withdrawalRatioCoin;
    setting.withdrawalRatioAmount = req.body.withdrawalRatioAmount ? parseFloat(req.body.withdrawalRatioAmount) : setting.withdrawalRatioAmount;

    // Sync minCoinForCashOut with withdrawalRatioCoin if withdrawalRatioAmount is 1 (standard ratio)
    // This ensures legacy frontends showing minCoinForCashOut display the correct ratio.
    if (setting.withdrawalRatioCoin > 0 && setting.withdrawalRatioAmount === 1) {
      setting.minCoinForCashOut = setting.withdrawalRatioCoin;
    } else if (req.body.minCoinForCashOut) {
      // If minCoinForCashOut was explicitly provided but ratio wasn't, use it for ratio too if ratio is 0
      if (!setting.withdrawalRatioCoin || setting.withdrawalRatioCoin === 0) {
        setting.withdrawalRatioCoin = setting.minCoinForCashOut;
        setting.withdrawalRatioAmount = 1;
      }
    }

    setting.privateKey = req.body.privateKey ? JSON.parse(req.body.privateKey.trim()) : setting.privateKey;
    setting.videoBanned = req.body.videoBanned ? req.body.videoBanned.toString().split(",") : setting.videoBanned;

    // Advanced AdMob Settings
    setting.admobPriority = req.body.admobPriority ? parseInt(req.body.admobPriority) : setting.admobPriority;
    setting.admobIntervalVideos = req.body.admobIntervalVideos ? parseInt(req.body.admobIntervalVideos) : setting.admobIntervalVideos;
    setting.admobIntervalPosts = req.body.admobIntervalPosts ? parseInt(req.body.admobIntervalPosts) : setting.admobIntervalPosts;
    setting.admobIntervalStochasticRange = req.body.admobIntervalStochasticRange ? parseInt(req.body.admobIntervalStochasticRange) : setting.admobIntervalStochasticRange;
    setting.admobMinOrganicBeforeFirstAd = req.body.admobMinOrganicBeforeFirstAd ? parseInt(req.body.admobMinOrganicBeforeFirstAd) : setting.admobMinOrganicBeforeFirstAd;
    setting.admobMaxAdsPerSession = req.body.admobMaxAdsPerSession ? parseInt(req.body.admobMaxAdsPerSession) : setting.admobMaxAdsPerSession;

    setting.nativeAdUnitIdAndroid = req.body.nativeAdUnitIdAndroid !== undefined ? req.body.nativeAdUnitIdAndroid : setting.nativeAdUnitIdAndroid;
    setting.nativeAdUnitIdIos = req.body.nativeAdUnitIdIos !== undefined ? req.body.nativeAdUnitIdIos : setting.nativeAdUnitIdIos;
    setting.interstitialAdUnitIdAndroid = req.body.interstitialAdUnitIdAndroid !== undefined ? req.body.interstitialAdUnitIdAndroid : setting.interstitialAdUnitIdAndroid;
    setting.interstitialAdUnitIdIos = req.body.interstitialAdUnitIdIos !== undefined ? req.body.interstitialAdUnitIdIos : setting.interstitialAdUnitIdIos;
    setting.rewardedAdUnitIdAndroid = req.body.rewardedAdUnitIdAndroid !== undefined ? req.body.rewardedAdUnitIdAndroid : setting.rewardedAdUnitIdAndroid;
    setting.rewardedAdUnitIdIos = req.body.rewardedAdUnitIdIos !== undefined ? req.body.rewardedAdUnitIdIos : setting.rewardedAdUnitIdIos;
    setting.bannerAdUnitIdAndroid = req.body.bannerAdUnitIdAndroid !== undefined ? req.body.bannerAdUnitIdAndroid : setting.bannerAdUnitIdAndroid;
    setting.bannerAdUnitIdIos = req.body.bannerAdUnitIdIos !== undefined ? req.body.bannerAdUnitIdIos : setting.bannerAdUnitIdIos;

    setting.rewardedAdCoinBonus = req.body.rewardedAdCoinBonus ? parseInt(req.body.rewardedAdCoinBonus) : setting.rewardedAdCoinBonus;
    setting.admobInternalPercentage = req.body.admobInternalPercentage ? parseInt(req.body.admobInternalPercentage) : setting.admobInternalPercentage;
    setting.admobExcludedCountries = req.body.admobExcludedCountries ? req.body.admobExcludedCountries.toString().split(",") : setting.admobExcludedCountries;

    // Remote Ad Control (New)
    setting.adsEnabled = req.body.adsEnabled !== undefined ? req.body.adsEnabled === "true" || req.body.adsEnabled === true : setting.adsEnabled;
    setting.internalAdsEnabled = req.body.internalAdsEnabled !== undefined ? req.body.internalAdsEnabled === "true" || req.body.internalAdsEnabled === true : setting.internalAdsEnabled;
    setting.preloadDepth = req.body.preloadDepth ? parseInt(req.body.preloadDepth) : setting.preloadDepth;
    setting.autoPlayEnabled = req.body.autoPlayEnabled !== undefined ? req.body.autoPlayEnabled === "true" || req.body.autoPlayEnabled === true : setting.autoPlayEnabled;
    setting.viewTrackingThreshold = req.body.viewTrackingThreshold ? parseInt(req.body.viewTrackingThreshold) : setting.viewTrackingThreshold;

    await setting.save();

    updateSettingFile(setting);

    return res.status(200).json({
      status: true,
      message: "Setting has been Updated by the admin.",
      data: setting,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//get setting
exports.getSetting = async (req, res) => {
  try {
    const setting = global.settingJSON ? global.settingJSON : null;
    if (!setting) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    return res.status(200).json({ status: true, message: "Success", data: setting });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//handle setting switch
exports.handleSwitch = async (req, res) => {
  try {
    if (!req.query.settingId || !req.query.type) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const setting = await Setting.findById(req.query.settingId);
    if (!setting) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    if (req.query.type === "isEffectActive") {
      setting.isEffectActive = !setting.isEffectActive;
    } else if (req.query.type === "fakeData") {
      setting.isFakeData = !setting.isFakeData;
    } else if (req.query.type === "stripe") {
      setting.stripeSwitch = !setting.stripeSwitch;
    } else if (req.query.type === "razorPay") {
      setting.razorPaySwitch = !setting.razorPaySwitch;
    } else if (req.query.type === "googlePlay") {
      setting.googlePlaySwitch = !setting.googlePlaySwitch;
    } else if (req.query.type === "flutterWave") {
      setting.flutterWaveSwitch = !setting.flutterWaveSwitch;
    } else if (req.query.type === "snippe") {
      setting.snippeSwitch = !setting.snippeSwitch;
    } else if (req.query.type === "admobAndroid") {
      setting.admobSwitchAndroid = !setting.admobSwitchAndroid;
    } else if (req.query.type === "admobIos") {
      setting.admobSwitchIos = !setting.admobSwitchIos;
    } else {
      return res.status(200).json({ status: false, message: "type passed must be valid." });
    }

    await setting.save();

    updateSettingFile(setting);

    return res.status(200).json({ status: true, message: "Success", data: setting });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//handle water mark setting
exports.updateWatermarkSetting = async (req, res) => {
  try {
    if (!req.body.settingId || !req.body.watermarkType) {
      return res.status(200).json({ status: false, message: "Invalid details!" });
    }

    const setting = await Setting.findById(req.body.settingId);
    if (!setting) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    const watermarkType = parseInt(req.body.watermarkType);

    if (watermarkType === 1) {
      if (!req.file) {
        return res.status(200).json({ status: false, message: "watermarkIcon must be requried." });
      }

      if (setting.watermarkIcon) {
        await storageService.deleteFile(setting.watermarkIcon);
      }

      const uploadResult = await storageService.uploadFile(req.file, "settings/watermark");
      setting.watermarkType = 1;
      setting.isWatermarkOn = true;
      setting.watermarkIcon = uploadResult.url;
    }

    if (watermarkType === 2) {
      if (setting.watermarkIcon) {
        await storageService.deleteFile(setting.watermarkIcon);
      }

      setting.watermarkType = 2;
      setting.isWatermarkOn = false;
      setting.watermarkIcon = "";
    }

    await setting.save();


    return res.status(200).json({
      status: true,
      message: "Setting has been Updated by admin.",
      setting: setting,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};
