/**
 * Advanced Ad Injection Helper - Version 3.0
 * Supports Hybrid Injection (AdMob + Internal Ads) and Stochastic Distribution.
 */

const getStochasticGap = (base, range) => {
    const min = Math.max(1, base - range);
    const max = base + range;
    return Math.floor(Math.random() * (max - min + 1)) + min;
};

const injectAds = (organicItems, internalAds, user = null, type = "video") => {
    return organicItems; // Completely disable ad injection to prevent lagging and conflicts

    // Check if user is ad-free
    if (user && user.isAdFree) return organicItems;

    const result = [];
    let organicIdx = 0;
    let internalAdIdx = 0;
    let sessionAdCount = 0;

    // Configuration
    const baseGap = type === "video" ? (settings.admobIntervalVideos || 5) : (settings.admobIntervalPosts || 10);
    const range = settings.admobIntervalStochasticRange || 2;
    const minOrganicBeforeFirst = settings.admobMinOrganicBeforeFirstAd || 3;
    const maxAds = settings.admobMaxAdsPerSession || 20;
    const internalPercentage = settings.admobInternalPercentage || 80; // 80 means 80% AdMob, 20% internal

    const injectedInternalIds = new Set();

    // 1. Handle Initial Cooldown
    for (let i = 0; i < minOrganicBeforeFirst && organicIdx < organicItems.length; i++) {
        result.push(organicItems[organicIdx++]);
    }

    while (organicIdx < organicItems.length) {
        // 2. Determine next gap
        const gap = getStochasticGap(baseGap, range);

        // 3. Add organic items
        for (let i = 0; i < gap && organicIdx < organicItems.length; i++) {
            result.push(organicItems[organicIdx++]);
        }

        // 4. Inject an ad (if session limit not reached)
        if (organicIdx < organicItems.length && sessionAdCount < maxAds) {
            const roll = Math.random() * 100;
            const useAdMob = roll < (settings.admobInternalPercentage || 80); // Probability for AdMob placeholder vs Internal

            // Check if AdMob is enabled globally (for either platform)
            const isAdMobEnabledAtAll = (settings.admobSwitchAndroid || settings.admobSwitchIos) && settings.adsEnabled !== false;

            if (useAdMob && isAdMobEnabledAtAll) {
                // Inject AdMob Placeholder
                result.push({
                    feedType: "ad_native_admob",
                    id: `admob_${Date.now()}_${organicIdx}`, // Unified id
                    placeholderId: `pos_${organicIdx}`, // descriptive placeholderId
                    adUnitId: type === "video" ? settings.admobNativeAdUnitAndroid : settings.admobBannerAdUnitAndroid, // Fallback to settings
                    isAd: true,
                    adUnitType: type === "video" ? "NATIVE" : "BANNER",
                    adType: "ADMOB"
                });
                sessionAdCount++;
            } else if (settings.internalAdsEnabled !== false && internalAds && internalAds.length > 0) {
                // Inject Internal Ad
                const ad = internalAds.find(a => !injectedInternalIds.has(a._id.toString()));
                if (ad) {
                    const adObj = ad.toObject ? ad.toObject() : ad;
                    injectedInternalIds.add(ad._id.toString());
                    result.push({
                        ...adObj,
                        feedType: "ad_internal",
                        id: adObj._id.toString(), // Unified id
                        isAd: true,
                        adType: "INTERNAL",
                        isAdSense: true // Legacy support
                    });
                    sessionAdCount++;
                }
            }
        }

        // Safeguard
        if (organicIdx >= organicItems.length) break;
    }

    return result;
};

module.exports = { injectAds };
