# Admin Panel: AdMob Configuration Guide

This guide describes how to implement the Advanced AdMob configuration interface in the Admin Panel.

## 1. Endpoints

- **Update Settings**: `PATCH /admin/setting/updateSetting`
- **Toggle Switches**: `PATCH /admin/setting/handleSwitch`

---

## 2. Configuration Fields (Tab: AdMob Settings)

The following fields should be added to the Settings page in the Admin Panel.

### Platform Toggles
Use the `handleSwitch` endpoint with the following types:
- **Enable AdMob (Android)**: `type: "admobAndroid"`
- **Enable AdMob (iOS)**: `type: "admobIos"`

### General Configuration
Send these via the `updateSetting` endpoint:
| Field Name | Type | Description |
|---|---|---|
| `admobPriority` | Number | Priority score for AdMob vs Internal Ads. |
| `admobInternalPercentage` | Number | % of ads that should be AdMob placeholders. |
| `admobIntervalVideos` | Number | Base video gap (e.g., 5). |
| `admobIntervalPosts` | Number | Base post gap (e.g., 10). |
| `admobIntervalStochasticRange` | Number | Random variance (+/-) for the gaps. |
| `admobMinOrganicBeforeFirstAd` | Number | Cooldown before the first ad. |
| `admobMaxAdsPerSession` | Number | Hard cap for ads per session. |
| `rewardedAdCoinBonus` | Number | Coins awarded for rewarded ads. |
| `admobExcludedCountries` | CSV String | List of countries to exclude from AdMob. |

### Ad Unit IDs (Android)
| Field Name | Type | Description |
|---|---|---|
| `nativeAdUnitIdAndroid` | String | Native Ad Unit ID. |
| `bannerAdUnitIdAndroid` | String | Banner Ad Unit ID. |
| `interstitialAdUnitIdAndroid` | String | Interstitial Ad Unit ID. |
| `rewardedAdUnitIdAndroid` | String | Rewarded Ad Unit ID. |

### Ad Unit IDs (iOS)
| Field Name | Type | Description |
|---|---|---|
| `nativeAdUnitIdIos` | String | Native Ad Unit ID. |
| `bannerAdUnitIdIos` | String | Banner Ad Unit ID. |
| `interstitialAdUnitIdIos` | String | Interstitial Ad Unit ID. |
| `rewardedAdUnitIdIos` | String | Rewarded Ad Unit ID. |

---

## 3. User Ad-Free Whitelisting
In the **User Details/Edit** page, add a toggle for:
- **`isAdFree`**: Boolean. 
- **Endpoint**: Use the existing user update endpoint (e.g., `PATCH /admin/user/update`).

---

## 4. UI Recommendations
- **Grouping**: Group fields by platform (Android vs iOS).
- **Tooltips**: Add tooltips explaining "Stochastic Range" (e.g., "Range: 2 means an interval of 5 will vary between 3 and 7 organically").
- **Validation**: Ensure intervals and percentages are positive numbers.
