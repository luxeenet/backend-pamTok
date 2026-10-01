# Advanced Unified Feed Integration Guide (v2.0)

This document provides technical specifications and professional UI/UX guidelines for integrating the **Luxeenet Unified Feed**. The feed is designed as a heterogeneous stream of content, including Reels, Standard Videos, Image Carousels, Sponsored Content (Ads), and Social Recommendations.

---

## 1. Feed Architecture & Discovery

The Home Feed (`GET /client/video/getAllVideos`) returns a mixed array of items. Each item must be identified using specific "discriminator" fields to determine its rendering engine and navigation behavior.

### **Content Type Matrix**

| Item Type | Key Discriminator | UI rendering Engine | Navigation Behavior |
| :--- | :--- | :--- | :--- |
| **Reel** | `isReel == true` && `type == "video"` | Vertical Full-Screen Player | Full-Screen Swipeable Vertical List |
| **Normal Video** | `isReel == false` && `type == "video"` | Horizontal/Classic Card | YouTube-style Detail Page |
| **Live Stream** | `feedType == "live"` | Live Badge + Preview | Live Stream Room |
| **Image Carousel** | `type == "image_carousel"` | Multi-Image Slider | Image Expansion / Profile View |
| **Sponsored (Ad)** | `isAd == true` | Premium Ad Card + CTA | External Link / Deep Link |
| **Recommendation** | `feedType == "profile_recommendation_list"` | Horizontal Profile Stack | Profile View / Follow Action |

---

## 2. Professional UI/UX Specifications

### **A. The "Reel" Experience**
Reels are the primary engagement driver.
- **Visual Marker**: Display a **Reels Icon** (film-strip) in the bottom-left of the thumbnail.
- **Aspect Ratio**: Must be forced to **9:16**.
- **UX**: Tapping a Reel should transition into a high-performance, vertical-scrolling full-screen player.
- **Micro-interactions**: Use a "bounce" effect on the Reel Mark when the item enters the viewport.

### **B. Live Streams**
Real-time interaction items.
- **Visual Marker**: Pulsing **"LIVE"** badge in the top-left.
- **Viewer Count**: Show real-time viewer count in the bottom-left.
- **UX**: Tapping should navigate directly to the live broadcast room.

### **C. Image Carousels**
Used for high-quality photography and multi-part stories.
- **Visual Marker**: Display a "Multiple Images" icon or a count (e.g., `1/5`) in the top-right corner.
- **Interaction**: Enable horizontal swiping with **haptic feedback** on slide transitions.
- **Indicators**: Use sleek, animated dot indicators at the bottom center.
- **UX**: Zoom-to-pinch should be enabled for individual images.

### **D. Sponsored Content (Ads)**
Designed to be non-intrusive yet high-converting.
- **Branding**: Must include a "Sponsored" or "Promoted" label near the username.
- **CTA Button**: Render a high-contrast action button (e.g., "Shop Now", "Learn More") using the `ctaLabel` and `ctaButtonStyle` fields.
- **UX**: Clicking the CTA should open the in-app browser or a deep link.

### **E. Profile Recommendations**
A social discovery module injected between content blocks.
- **UI Design**: Use a **Glassmorphism** card containing a horizontally scrollable list of profiles.
- **Content**: Show profile image, username, and a "Follow" button.
- **Animation**: Cards should have a subtle "shine" effect to differentiate them from organic content.

---

## 3. Data Model & Discriminator Logic (Backend Sync)

When processing the `data` array from the API, use the following logic:

```javascript
const renderFeedItem = (item) => {
  // 1. Check for Profile Recommendations
  if (item.feedType === "profile_recommendation_list") {
    return <RecommendationList profiles={item.profiles} />;
  }

  // 2. Check for Live Streams
  if (item.feedType === "live") {
    return <LiveStreamCard liveData={item} />;
  }

  // 3. Check for Sponsored Ads
  if (item.isAd === true) {
    return <SponsoredCard adData={item} />;
  }

  // 3. Organic Content Discrimination
  if (item.type === "image_carousel") {
    return <CarouselItem images={item.images} />;
  }

  if (item.type === "video") {
    if (item.isReel === true) {
      return <ReelItem videoData={item} showReelMark={true} />;
    } else {
      return <StandardVideoItem videoData={item} />;
    }
  }

  return <FallbackItem />;
};
```

---

## 4. Performance & UX Best Practices

### **Adaptive Quality selection (AQS)**
The API returns multiple URLs (`videoUrl`, `videoUrlMedium`, `videoUrlLow`).
- **High Bandwidth**: Use `videoUrl` (480p) or `videoUrl720p`.
- **Low Bandwidth / Data Saver**: Use `videoUrlLow`.
- **Prefetching**: Prefetch the next 3 items in the feed to ensure zero-latency playback.

### **Smooth Transitions**
- Use **Hero Animations** when transitioning from a Feed thumbnail to the Full-Screen Reel player.
- Implement **Shimmer Loading** states for each specific card type to maintain layout stability.

### **Monetization (Locked Content)**
- If `isLocked == true`, overlay a "Premium Content" badge with the `coins` amount.
- Trigger the **Purchase Bottom Sheet** on click instead of navigating.

---

## 5. Summary of API Identifiers

| Field | Possible Values | Description |
| :--- | :--- | :--- |
| `type` | `"video"`, `"image_carousel"` | Core content type |
| `isReel` | `true`, `false` | Sub-type for videos (Vertical vs. Horizontal) |
| `isAd` | `true`, `false` | Flag for sponsored content |
| `feedType` | `"video"`, `"profile_recommendation_list"` | Meta-type for the feed item |
| `isLocked` | `true`, `false` | Paid content status |
| `playbackConfig` | `Object` | Playback hints (autoPlay, loop, isMuted, preload) |

---

## 6. Professional Media Playback & Autoplay Engine

To achieve a "TikTok/Instagram" grade experience, the frontend must implement a robust media orchestration engine using the `playbackConfig` hints.

### **A. Viewport Detection (Autoplay/Pause)**
- **Rule**: Only the media item most visible in the viewport (typically > 80% visibility) should play.
- **Implementation**:
    - Use `VisibilityDetector` (Flutter) or `IntersectionObserver` (Web).
    - When a new item becomes dominant, stop the previous one and start the current one.
    - **Logic**: 
      ```dart
      if (item.playbackConfig.autoPlay && isVisible) {
        videoController.play();
      } else {
        videoController.pause();
      }
      ```

### **B. Muting & Audio Policy**
- **Default State**: Initial autoplay should be **Muted** (`isMuted: true`) to comply with OS policies.
- **User Intent**: Once a user taps to unmute, persist that state across the session for subsequent items.
- **Haptic Feedback**: Trigger a light haptic tap when the user toggles mute.

### **C. Intelligent Pre-fetching (Zero-Latency)**
- **Rule**: Use the `preload: true` hint to initialize controllers before the item is scrolled into view.
- **Strategy**:
    - Pre-initialize the next 2 items in the feed.
    - Dispose of controllers that are more than 5 items away to save memory.
    - **Buffer Management**: Set a high initial buffer for the first 2 seconds of video to ensure instant start.

### **D. Looping Logic**
- **Reels (`isReel: true`)**: Must loop infinitely (`loop: true`).
- **Normal Videos**: Should play once and show a "Replay" button or move to the next item automatically (if configured).

### **E. Haptic Feedback & Interaction**
- **Double Tap to Like**: Use a heavy haptic feedback (`HapticFeedback.heavyImpact`).
- **Scroll Transition**: Add a subtle "thud" or light vibration when the scroll snaps to a new full-screen Reel.
- **Long Press**: Show a "Not Interested" or "Save" menu with a medium haptic pulse.

---

## 7. Performance Benchmarks
- **Time to First Frame (TTFF)**: < 300ms.
- **Scroll Smoothness**: Consistent 60/120 FPS.
- **Memory usage**: < 350MB for the feed module.
