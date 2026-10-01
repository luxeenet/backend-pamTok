# AdMob Advanced Integration Guide (Backend-Controlled)

This guide outlines how the frontend should implement the AdMob system using the advanced, backend-controlled logic.

## 1. Fetching Configuration

The app should fetch global settings at startup and store them in memory.

**Endpoint:** `GET /client/setting/getSetting`

**Key AdMob Fields:**
- `admobSwitchAndroid` / `admobSwitchIos`: Global toggles.
- `admobIntervalVideos`: Base gap between ads in Reels.
- `admobIntervalStochasticRange`: Variance for the gap.
- `admobMinOrganicBeforeFirstAd`: Initial cooldown.
- `admobMaxAdsPerSession`: Hard cap for the session.
- `rewardedAdCoinBonus`: Coins to show in Reward UI.
- Unit IDs: `nativeAdUnitIdAndroid`, `interstitialAdUnitIdAndroid`, etc.

---

## 2. Handling the Powered-Up Feed

The backend now injects "Ad Markers" directly into the feed. This ensures the backend has full control over where ads appear.

### Feed Response Item for AdMob:
```json
{
  "isAd": true,
  "adType": "ADMOB",
  "adUnitType": "NATIVE", // or "BANNER"
  "placeholderId": "admob_1713778000000_5"
}
```

### Feed Response Item for Internal Ads:
```json
{
  "isAd": true,
  "adType": "INTERNAL",
  "caption": "Check out this product!",
  "videoUrl": "...",
  "ctaLink": "..."
}
```

**Implementation Strategy:**
1. When iterating through the feed, check `adType`.
2. If `adType === "ADMOB"`, render a native ad unit using the unit IDs from the settings.
3. If `adType === "INTERNAL"`, render it as a standard video/post but with the CTA overlay.

---

## 3. Session Management & Optimization

### Session Capping
Track the number of ads shown in the current app session. If `admobMaxAdsPerSession` is reached, skip rendering ad markers or replace them with organic content.

### Zero-Lag Preloading
To prevent frontend lagging:
1. **Pre-load**: When the user is at index $i$, and there is an ad marker at index $i+3$, start loading the AdMob unit in the background immediately.
2. **Cache**: Keep at least one AdMob unit "warmed up" in the background.

### VIP / Ad-Free Users
If the `User` object has `isAdFree: true`, the backend will automatically stop injecting ads into the feed. However, the frontend should still respect this flag for any hard-coded ad placements if they exist.

---

## 4. Rewarded Ads
When a user watches a rewarded ad, use the `rewardedAdCoinBonus` from settings to inform the user how many coins they will earn. Call the existing coin-award API after successful completion.

## 5. Fallback Logic
If an AdMob unit fails to load (e.g., "No Fill"), the frontend should:
1. Attempt to show an internal ad if a cached one is available.
2. If no ad is available, smoothly collapse the ad slot and show the next organic item.
