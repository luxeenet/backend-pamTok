# Frontend Guide: Fixing Native Ad Integration (Reels Feed)

This guide addresses the issue where native ads fail to appear in the Reels feed, showing "Discover More Content" instead. This was caused by a mismatch between the keys used for preloading and retrieving AdMob ads.

## 1. Problem Description

- **Internal Preloading**: The `AdMobController` preloads ads using a generated key `ad_$index` (where `$index` is the position in the feed).
- **Retrieval Inconsistency**: The `AdMobNativeWidget` was attempting to retrieve ads using `reel.placeholderId`. If `placeholderId` was missing or empty in the API response, it defaulted to an empty string, failing to find the preloaded ad.

---

## 2. Proposed Fixes

### 2.1 Update `AdMobNativeWidget`

The widget must now accept the feed `index` to reconstruct the fallback key if `placeholderId` is missing.

**File:** `admob_native_widget.dart`

```dart
class AdMobNativeWidget extends StatelessWidget {
  final Reel reel;
  final int index; // [NEW] Added index parameter

  AdMobNativeWidget({required this.reel, required this.index});

  @override
  Widget build(BuildContext context) {
    // [FIX] Use reel.placeholderId OR reconstruct the preload key using index
    final String adKey = reel.placeholderId ?? "ad_$index";
    
    // Example retrieval logic
    final nativeAd = AdMobController.to.getNativeAd(adKey);
    
    if (nativeAd == null) {
      return DiscoverMoreContentFallback(); 
    }

    return NativeAdView(ad: nativeAd);
  }
}
```

### 2.2 Update `PreviewReelsView`

Pass the current feed index to the `AdMobNativeWidget`.

**File:** `reels_widget.dart`

```dart
// Inside the PageView.builder or equivalent list builder
PageView.builder(
  itemCount: reels.length,
  itemBuilder: (context, index) {
    final reel = reels[index];
    
    if (reel.isAd) {
      return AdMobNativeWidget(
        reel: reel, 
        index: index, // [NEW] Pass the index here
      );
    }
    
    return ReelPlayerItem(reel: reel);
  },
)
```

---

## 3. Verification Plan

### Manual Verification Steps
1. **Swipe through Reels**: Scroll through the feed and ensure that AdMob ads appear at the expected intervals.
2. **Check Fallbacks**: Verify that "Discover More Content" only appears if a real ad failure occurs (e.g., no fill), not due to key mismatch.
3. **Preload Sync**: Verify in logs (if applicable) that `preload(ad_$index)` matches the key used in `get(ad_$index)`.

---

> [!TIP]
> Ensure that the backend continues to provide `placeholderId` wherever possible, but this frontend change provides a robust fallback for locally generated ad slots.
