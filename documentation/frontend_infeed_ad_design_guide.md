# Frontend Guide: In-Feed Ad Design (Reel-Style AdMob Ads)

This comprehensive guide describes how to design and implement **in-feed ads** inside the Reels and Posts feed. Ads must blend naturally with the Reel experience while fully complying with **Google AdMob policies**.

---

## 1. Test Ad Unit IDs (Development Only)

> [!CAUTION]
> **NEVER** ship production builds with test IDs. Replace with real IDs from the backend settings before release.

| Ad Format             | Test Ad Unit ID                          |
|-----------------------|------------------------------------------|
| App Open              | `ca-app-pub-3940256099942544/9257395915`  |
| Banner                | `ca-app-pub-3940256099942544/6300978111`  |
| Interstitial          | `ca-app-pub-3940256099942544/1033173712`  |
| Rewarded              | `ca-app-pub-3940256099942544/5224354917`  |
| Rewarded Interstitial | `ca-app-pub-3940256099942544/5354046379`  |
| Native Advanced       | `ca-app-pub-3940256099942544/2247696110`  |
| Native Video          | `ca-app-pub-3940256099942544/1044960115`  |

**Production IDs** are fetched dynamically from:
`GET /client/setting/getSetting` → `nativeAdUnitIdAndroid`, `bannerAdUnitIdAndroid`, etc.

---

## 2. Backend Feed Response (Ad Markers)

The backend injects ad markers into the Reels/Posts feed via `adInjection.js`. When the frontend receives a feed item, check the `isAd` flag:

```json
{
  "isAd": true,
  "adType": "ADMOB",
  "adUnitType": "NATIVE",
  "placeholderId": "admob_1713778000000_5"
}
```

| Field           | Value          | Meaning                                   |
|-----------------|----------------|-------------------------------------------|
| `isAd`          | `true`         | This slot is an ad, not organic content.  |
| `adType`        | `"ADMOB"`      | Render an AdMob native ad.                |
| `adUnitType`    | `"NATIVE"` / `"BANNER"` | Which ad format to load.         |
| `placeholderId` | String         | Unique ID for deduplication/tracking.     |

---

## 3. Ad Card Layout (Reel-Style Design)

The ad should occupy the **full viewport** just like a regular Reel, swiped vertically. The goal is a premium, immersive card that feels native to the feed.

### 3.1 Full-Screen Structure (Top → Bottom)

```
┌──────────────────────────────────────┐
│  ┌────────────────────────────────┐  │
│  │   "Sponsored"  •  ▶ Ad        │  │  ← Header Bar
│  └────────────────────────────────┘  │
│                                      │
│                                      │
│         ┌────────────────┐           │
│         │                │           │
│         │  AdMob Native  │           │
│         │  Media View    │           │
│         │  (Image/Video) │           │
│         │                │           │
│         └────────────────┘           │
│                                      │
│  ┌─ Ad Headline ──────────────────┐  │
│  │  "Amazing Product - Buy Now"   │  │
│  └────────────────────────────────┘  │
│  ┌─ Ad Body ──────────────────────┐  │
│  │  "Short description text..."   │  │
│  └────────────────────────────────┘  │
│                                      │
│  ┌─ AdChoices Icon ──────────┐       │  ← Top-right overlay
│  └───────────────────────────┘       │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  ┌─────────┐   ★ 4.5  FREE   │  │  ← App Install Row
│  │  │  App     │   [Install]     │  │     (if app-install ad)
│  │  │  Icon    │                 │  │
│  │  └─────────┘                  │  │
│  └────────────────────────────────┘  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │     [ CTA BUTTON ]            │  │  ← Call to Action
│  └────────────────────────────────┘  │
│                                      │
│  ┌─ Right Action Bar ────────┐       │  ← Mimics Reel sidebar
│  │   🔇  Mute/Unmute         │       │
│  │   ⓘ  Why this ad?         │       │
│  │   🚩  Report              │       │
│  └───────────────────────────┘       │
│                                      │
└──────────────────────────────────────┘
```

### 3.2 Design Specifications

| Element               | Spec                                                                                     |
|------------------------|------------------------------------------------------------------------------------------|
| **Background**         | Dark gradient (`#0D0D0D` → `#1A1A2E`), matching the Reel viewer theme.                  |
| **"Sponsored" Label**  | **REQUIRED by AdMob.** Top-left, font: 11sp, color: `#AAAAAA`, text: `"Sponsored"`.     |
| **Ad Media**           | `MediaView` from AdMob SDK. Aspect ratio `16:9` or `9:16` (video ads). Center-cropped.   |
| **Headline**           | `NativeAd.headline`. Font: 18sp bold, color: `#FFFFFF`, max 2 lines, ellipsize.          |
| **Body Text**          | `NativeAd.body`. Font: 13sp, color: `#CCCCCC`, max 3 lines, ellipsize.                   |
| **CTA Button**         | `NativeAd.callToAction`. Rounded pill (24dp radius), gradient fill, font: 14sp bold, white. |
| **AdChoices**          | `AdChoicesView` — **MANDATORY**. Top-right corner, 20×20dp. Never hide or cover this.     |
| **Star Rating**        | `NativeAd.starRating` — Show 5-star widget if available (app-install ads).                |
| **App Icon**           | `NativeAd.icon` — 40×40dp rounded square if present.                                     |
| **Right Action Bar**   | Vertical column on the right side (matches Reel like/comment/share bar position).         |

### 3.3 Color Palette

```
Primary Gradient:    #6C63FF → #3F51B5  (CTA Button, accents)
Background:          #0D0D0D → #1A1A2E  (Full-screen dark)
Text - Primary:      #FFFFFF
Text - Secondary:    #CCCCCC
Text - Label:        #AAAAAA
Overlay:             rgba(0, 0, 0, 0.4)  (Media overlay for readability)
```

---

## 4. AdMob Policy Compliance Checklist

> [!IMPORTANT]
> Failure to comply with these policies will result in **account suspension**. Every item below is mandatory.

### 4.1 Required Labels & Disclosures

| Requirement                                | Implementation                                                        |
|-------------------------------------------|-----------------------------------------------------------------------|
| **"Sponsored" or "Ad" label**              | Always visible at the top of the ad card. Cannot be hidden/obscured.  |
| **AdChoices icon**                         | Use `AdChoicesView`. Top-right corner. Don't overlay with other UI.   |
| **"Why this ad?" link**                    | AdMob SDK provides this automatically via AdChoices.                  |

### 4.2 Interaction Rules

| Rule                                       | Detail                                                               |
|-------------------------------------------|----------------------------------------------------------------------|
| **No accidental clicks**                   | CTA button must have ≥48dp touch target. Don't put close buttons near CTA. |
| **No misleading UI**                       | Ad must not mimic system notifications, dialogs, or error messages.  |
| **No forced interaction**                  | User must NOT be forced to click the ad. The feed must be swipeable past the ad. |
| **No incentivized clicks**                 | Don't reward users for clicking ads (this is different from *rewarded ads*). |
| **Distinguishable from content**           | The "Sponsored" label and visual styling must clearly differentiate the ad. |
| **No covering ad content**                 | Never overlap custom UI elements over the AdMob `NativeAdView` content areas. |

### 4.3 Ad Rendering Registration

```
// Pseudocode — Register all views with the NativeAdView
nativeAdView.headlineView     = headlineTextView
nativeAdView.bodyView         = bodyTextView
nativeAdView.callToActionView = ctaButton
nativeAdView.iconView         = appIconView
nativeAdView.mediaView        = mediaView
nativeAdView.starRatingView   = starRatingView
nativeAdView.advertiserView   = advertiserTextView
nativeAdView.adChoicesView    = adChoicesContainer

// CRITICAL: Set the native ad on the view LAST
nativeAdView.setNativeAd(nativeAd)
```

> [!WARNING]
> You **must** register every view with the `NativeAdView`. Unregistered views will not track impressions/clicks and violate AdMob policies.

---

## 5. Ad Format Decision Matrix

The backend tells you the `adUnitType`. Use this matrix to decide which SDK ad format to load:

| `adUnitType` | SDK Format         | When to Use                           | Unit ID Key (Settings)         |
|-------------|--------------------|----------------------------------------|--------------------------------|
| `NATIVE`    | Native Advanced    | **Reels feed** — full-screen card      | `nativeAdUnitId[Android/Ios]`  |
| `BANNER`    | Banner             | **Posts feed** — inline compact banner | `bannerAdUnitId[Android/Ios]`  |

### Additional Formats (Triggered by App Events, NOT Feed Markers)

| Format              | Trigger                                    | Unit ID Key (Settings)              |
|--------------------|--------------------------------------------|--------------------------------------|
| Interstitial        | Between screen transitions (e.g., after X reels) | `interstitialAdUnitId[Android/Ios]` |
| Rewarded            | User-initiated ("Watch ad for coins")      | `rewardedAdUnitId[Android/Ios]`      |
| Rewarded Interstitial | Mid-session opt-in reward               | Use test ID during dev               |
| App Open            | App cold start / foreground resume         | Use test ID during dev               |

---

## 6. Native Ad in Reels Feed — Implementation Steps

### Step 1: Load the Ad Early (Preload Strategy)

```
// Pseudocode
func onFeedItemVisible(index: Int) {
    // Look ahead 3 items for an ad marker
    let lookahead = feedItems[index+1 ... index+3]
    for item in lookahead {
        if item.isAd && item.adType == "ADMOB" && item.adUnitType == "NATIVE" {
            preloadNativeAd(item.placeholderId)
        }
    }
}

func preloadNativeAd(placeholderId: String) {
    if adCache[placeholderId] != nil { return } // Already cached
    
    let adLoader = AdLoader(adUnitId: settings.nativeAdUnitId)
    adLoader.load { ad in
        adCache[placeholderId] = ad
    }
}
```

### Step 2: Render the Full-Screen Ad Card

When the user swipes to the ad marker:

1. **Check cache** → If a preloaded ad exists for this `placeholderId`, render it instantly.
2. **Show loading state** → If the ad hasn't loaded yet, show a shimmer placeholder with the "Sponsored" label visible.
3. **Render the `NativeAdView`** → Use the full-screen layout from Section 3.

### Step 3: Build the UI Layout (Flutter / Android / iOS)

```xml
<!-- Android XML Example -->
<com.google.android.gms.ads.nativead.NativeAdView
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#0D0D0D">

    <!-- Sponsored Label (REQUIRED) -->
    <TextView
        android:id="@+id/ad_sponsored_label"
        android:text="Sponsored"
        android:textColor="#AAAAAA"
        android:textSize="11sp"
        android:layout_gravity="top|start"
        android:padding="12dp" />

    <!-- AdChoices Container (MANDATORY) -->
    <FrameLayout
        android:id="@+id/ad_choices_container"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_gravity="top|end"
        android:padding="8dp" />

    <!-- Media View (Image or Video) -->
    <com.google.android.gms.ads.nativead.MediaView
        android:id="@+id/ad_media"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1" />

    <!-- Headline -->
    <TextView
        android:id="@+id/ad_headline"
        android:textColor="#FFFFFF"
        android:textSize="18sp"
        android:textStyle="bold"
        android:maxLines="2"
        android:ellipsize="end"
        android:paddingHorizontal="16dp" />

    <!-- Body -->
    <TextView
        android:id="@+id/ad_body"
        android:textColor="#CCCCCC"
        android:textSize="13sp"
        android:maxLines="3"
        android:ellipsize="end"
        android:paddingHorizontal="16dp" />

    <!-- CTA Button -->
    <Button
        android:id="@+id/ad_cta_button"
        android:layout_width="match_parent"
        android:layout_height="48dp"
        android:layout_margin="16dp"
        android:textColor="#FFFFFF"
        android:textSize="14sp"
        android:textStyle="bold"
        android:background="@drawable/gradient_pill_button" />

</com.google.android.gms.ads.nativead.NativeAdView>
```

### Step 4: Handle No-Fill / Errors

```
func onAdFailedToLoad(error) {
    // 1. Try to show an internal ad if cached
    if internalAdCache.isNotEmpty {
        renderInternalAd(internalAdCache.pop())
        return
    }
    // 2. Collapse the ad slot — show next organic item
    removeAdMarkerFromFeed(placeholderId)
    scrollToNextItem()
}
```

---

## 7. Banner Ad in Posts Feed — Implementation

For `adUnitType == "BANNER"` in the Posts feed:

### Layout
```
┌──────────────────────────────────────┐
│  Post Item (organic)                 │
├──────────────────────────────────────┤
│  ┌── Ad Banner ───────────────────┐  │
│  │  "Ad" label    [AdChoices ▸]   │  │
│  │  ┌─────────────────────────┐   │  │
│  │  │   Google AdMob Banner   │   │  │
│  │  │   (320×250 or adaptive) │   │  │
│  │  └─────────────────────────┘   │  │
│  └────────────────────────────────┘  │
├──────────────────────────────────────┤
│  Post Item (organic)                 │
└──────────────────────────────────────┘
```

### Design Specs
| Element        | Spec                                                  |
|----------------|-------------------------------------------------------|
| Container      | Card with 12dp border radius, subtle border `#2A2A2A` |
| Background     | `#121212` (dark) or `#F5F5F5` (light)                 |
| "Ad" Label     | Top-left, 10sp, color `#999999`                       |
| Banner Size    | Use `AdaptiveBanner` for best fill rate               |
| Padding        | 8dp all around the banner container                   |

---

## 8. Interstitial Ads (Full-Screen Transitions)

### When to Show
- After the user has watched **N reels** (value from `admobIntervalVideos` setting).
- On **screen transitions** (e.g., Reels → Profile → back to Reels).

### Rules
- **Never** show immediately on app launch.
- **Never** show during user-initiated actions (e.g., while typing a comment).
- **Always** preload before showing:

```
// Preload
InterstitialAd.load(adUnitId: settings.interstitialAdUnitId) { ad in
    cachedInterstitial = ad
}

// Show (at a natural break point)
if cachedInterstitial != nil {
    cachedInterstitial.show()
}
```

---

## 9. Rewarded Ads

### Trigger
User voluntarily clicks a **"Watch Ad for X Coins"** button.

### UI Flow
1. Show button: `"🎬 Watch Ad → Earn ${rewardedAdCoinBonus} Coins"`.
2. Load the rewarded ad in the background when the button becomes visible.
3. On click → show the rewarded ad.
4. On completion → animate coin addition and call the backend reward endpoint.
5. On skip/close early → show no reward, do NOT call the backend.

### Placement Suggestions
- Profile screen ("Boost your coins!")
- Wallet screen ("Earn free coins")
- After running out of coins for gifting

---

## 10. Internal Ads (Reel-Style — Existing Campaign System)

When `adType === "INTERNAL"`, render the ad as a **regular Reel** but with these additions:

```
┌──────────────────────────────────────┐
│  "Sponsored" label (top-left)        │
│                                      │
│  ┌────────────────────────────────┐  │
│  │                                │  │
│  │      Internal Ad Video         │  │
│  │      (plays like a Reel)       │  │
│  │                                │  │
│  └────────────────────────────────┘  │
│                                      │
│  Caption: "Check out this product!"  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  [ Visit Link → ]             │  │  ← CTA from `ctaLink`
│  └────────────────────────────────┘  │
│                                      │
│  Right sidebar: Like, Comment, Share │
│  (Same as regular Reel)             │
└──────────────────────────────────────┘
```

- Use the existing `videoUrl` to play the video.
- Show `caption` as the description text.
- Render a **CTA button** using `ctaLink` — opens in the in-app browser.
- Always show the **"Sponsored"** label.

---

## 11. Session Management

### Ad Counter
```
class AdSessionManager {
    var adsShownThisSession = 0
    let maxAdsPerSession = settings.admobMaxAdsPerSession // e.g., 20

    func shouldShowAd() -> Bool {
        return adsShownThisSession < maxAdsPerSession
    }

    func onAdShown() {
        adsShownThisSession += 1
    }

    func resetOnNewSession() {
        adsShownThisSession = 0
    }
}
```

### Ad-Free Users
If `user.isAdFree == true`:
- Backend stops injecting ad markers (automatic).
- Frontend should **also** skip any hard-coded ad placements.
- Hide "Watch Ad" buttons for rewarded ads.

---

## 12. Preloading & Performance Strategy

| Strategy                | Detail                                                               |
|------------------------|----------------------------------------------------------------------|
| **Lookahead Preload**   | When user is at index `i`, preload ads at `i+2` and `i+3`.          |
| **Warm Cache**          | Always keep 1 native ad and 1 interstitial ad pre-cached.           |
| **Lazy Rendering**      | Only inflate the `NativeAdView` when the ad is 1 item away from view. |
| **Recycle Ad Views**    | Reuse `NativeAdView` instances to minimize memory allocation.        |
| **Timeout Fallback**    | If an ad doesn't load within 5 seconds, skip to next organic item.   |
| **Background Loading**  | Load ads on a background thread; never block the UI thread.          |

---

## 13. Shimmer Placeholder (While Ad Loads)

While the ad is loading, show a styled placeholder:

```
┌──────────────────────────────────────┐
│  "Sponsored"            (real text)  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  ░░░░░░░░░░░░░░░░░░░░░░░░░░  │  │  ← Shimmer media area
│  │  ░░░░░░░░░░░░░░░░░░░░░░░░░░  │  │
│  │  ░░░░░░░░░░░░░░░░░░░░░░░░░░  │  │
│  └────────────────────────────────┘  │
│                                      │
│  ░░░░░░░░░░░░░░░░░░░░ (headline)    │
│  ░░░░░░░░░░░░░ (body)               │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  ░░░░░░░░░░░ (CTA shimmer)    │  │
│  └────────────────────────────────┘  │
└──────────────────────────────────────┘
```

- Use animated shimmer effect (gradient sweep).
- The **"Sponsored" label must remain visible** even during loading (AdMob requirement).
- Duration: show shimmer for max **5 seconds**, then fallback to organic content.

---

## 14. Animations & Micro-Interactions

| Animation              | Spec                                                                  |
|------------------------|-----------------------------------------------------------------------|
| **Ad Card Entry**       | Fade-in + slight scale-up (0.95 → 1.0) over 300ms when swiped to.   |
| **CTA Button Pulse**    | Subtle pulse animation every 3 seconds to draw attention.             |
| **Shimmer Sweep**       | Linear gradient sweep from left → right, 1.5s loop.                  |
| **Ad Dismiss**          | If skipped (swipe away), standard Reel exit animation applies.        |
| **Reward Celebration**  | On rewarded ad completion: confetti + coin bounce animation.          |

---

## 15. Dark Mode & Light Mode Support

| Element            | Dark Mode         | Light Mode        |
|--------------------|--------------------|-------------------|
| Background         | `#0D0D0D`          | `#FFFFFF`         |
| Card Background    | `#1A1A2E`          | `#F8F9FA`         |
| Headline           | `#FFFFFF`          | `#1A1A1A`         |
| Body Text          | `#CCCCCC`          | `#666666`         |
| Sponsored Label    | `#AAAAAA`          | `#999999`         |
| CTA Gradient       | `#6C63FF → #3F51B5` | `#4CAF50 → #2E7D32` |
| Shimmer Base       | `#2A2A2A`          | `#E0E0E0`         |
| Shimmer Highlight  | `#3A3A3A`          | `#F5F5F5`         |

---

## 16. Quick Reference: AdMob SDK Imports

### Android (Kotlin)
```kotlin
import com.google.android.gms.ads.AdLoader
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.nativead.NativeAd
import com.google.android.gms.ads.nativead.NativeAdView
import com.google.android.gms.ads.nativead.MediaView
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.rewarded.RewardedAd
```

### iOS (Swift)
```swift
import GoogleMobileAds

// GADNativeAd, GADNativeAdView, GADMediaView
// GADInterstitialAd, GADRewardedAd
```

### Flutter
```yaml
# pubspec.yaml
dependencies:
  google_mobile_ads: ^5.1.0
```

```dart
import 'package:google_mobile_ads/google_mobile_ads.dart';
```

---

## 17. Complete Feed Rendering Logic (Pseudocode)

```
func renderFeedItem(item) {
    if (!item.isAd) {
        renderOrganicReel(item)
        return
    }

    if (!adSessionManager.shouldShowAd()) {
        skipAdSlot(item)
        return
    }

    switch (item.adType) {
        case "ADMOB":
            switch (item.adUnitType) {
                case "NATIVE":
                    renderFullScreenNativeAd(item.placeholderId)
                    break
                case "BANNER":
                    renderInlineBannerAd(item.placeholderId)
                    break
            }
            adSessionManager.onAdShown()
            break

        case "INTERNAL":
            renderInternalReelAd(item)
            adSessionManager.onAdShown()
            break
    }
}
```

---

> [!TIP]
> Keep the ad experience **premium**. A well-designed ad that blends with the Reel aesthetic will have higher engagement and better eCPM. Invest time in the CTA button gradient, shimmer quality, and smooth transitions.

> [!NOTE]
> For testing, always initialize the AdMob SDK with test device IDs to avoid invalid traffic flags:
> ```
> MobileAds.initialize()
> RequestConfiguration.Builder()
>     .setTestDeviceIds(listOf("YOUR_DEVICE_ID"))
>     .build()
> ```
