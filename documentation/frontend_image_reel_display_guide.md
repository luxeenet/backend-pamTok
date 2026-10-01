# Frontend Guide: Displaying Image Reels (Carousel)

This guide explains how to integrate and display `image_carousel` type reels in the feed and preview screens.

> [!CAUTION]
> **INFINITE LOADING FIX**: If your carousel reels are stuck on a loading spinner, see the [Image Reel Repair Kit](file:///c:/Users/news/live/Shortie/Source%20Code/admin/backend/documentation/FRONTEND_IMAGE_REEL_REPAIR_KIT.md).


---

## 1. Identifying the Content Type

The backend returns a `type` field for every reel. You **MUST** use this field to decide which player component to render.

- `type: "video"`: Render the standard `VideoPlayer`.
- `type: "image_carousel"`: Render a swipeable `ImageCarousel` component.

### Data Structure (JSON Response)
```json
{
  "_id": "60d5ec...",
  "type": "image_carousel",
  "images": [
    "https://cdn.example.com/image1.jpg",
    "https://cdn.example.com/image2.jpg",
    "https://cdn.example.com/image3.jpg"
  ],
  "videoImage": "https://cdn.example.com/thumbnail.jpg",
  "songTitle": "Original Sound - CreatorName",
  "singerName": "CreatorName",
  "songImage": "https://cdn.example.com/user.jpg",
  ...
}
```

---

## 2. Reels Feed Integration

When a reel has `type: "image_carousel"`, you should replace the full-screen video player with a horizontal swipeable container.

### A. The Carousel Component
- **Engine**: Use `PageView` (Flutter), `ViewPager2` (Android/Kotlin), or `UIPageViewController` (iOS/Swift).
- **Aspect Ratio**: All images in the carousel are optimized to **9:16**. Ensure the container fills the screen exactly like the video player.
- **Image Scaling**: Use `Aspect Fill` (Center Crop) to ensure no black bars are visible.

### B. Audio Synchronization & Visibility
Even though there is no video, image reels typically have audio (either a library song or original sound).
- **Auto-Play**: Start playing the audio as soon as the reel becomes visible.
- **Looping**: The audio should loop continuously.
- **Conditional Visibility**: If both `songId` and `originalVideoId` are missing (or no audio metadata is returned), you **MUST** hide the rotating audio disk/profile icon and the scrolling song title. The UI should look clean without "empty" music labels.

### C. UI Overlays (Indicators)
- **Pagination**: Show a small indicator (dots or `1/5`) at the top right or bottom of the screen to indicate multiple images.
- **Auto-Swipe (Optional)**: If the user doesn't swipe manually, you can optionally auto-advance the images every 3-5 seconds, but manual swipe is prioritized.

### D. Social Interactions & Engagement
Aside from the player (Video vs. Carousel), **all other interactions MUST remain identical** to a normal video reel:
- **Sidebar Actions**: Like, Comment, Share, and Gift buttons should be functional and in the same position.
- **Profile Info**: Username, Profile Image, and Follow button should behave normally.
- **Interactions**: Tapping the Like icon or Double-tapping the image should trigger the like action.
- **Reporting**: The "More" or "Report" options must remain available.

---

## 3. Reel Preview (Grid / Profile)

In the user profile or search grid, image reels should be distinguishable from videos.

### A. Thumbnail Selection
- Use the `videoImage` field as the cover photo for the grid. This is a pre-generated high-quality thumbnail of the first image.

### B. Carousel Indicator Icon
- **Requirement**: Overlay a "Multiple Images" icon (e.g., a stack of cards or a carousel icon) in the top-right corner of the grid item.
- **Design**: White icon with a subtle drop shadow to ensure visibility on all backgrounds.

---

## 4. Optimization Best Practices

1. **Preloading**: 
   - When the user is viewing Reel N, preload the first 2 images of Reel N+1 (if it's a carousel) to ensure zero-latency swiping.
2. **Caching**:
   - Use a standard image caching library (e.g., `CachedNetworkImage`, `Glide`, or `SDWebImage`) for the `images` array.
3. **Memory Management**:
   - Dispose of the carousel images when the reel is scrolled out of view to avoid memory leaks on long sessions.

---

## 5. Summary Checklist for Frontend

- [ ] Check `type` field for every reel.
- [ ] Implement `ImageCarousel` for `type: "image_carousel"`.
- [ ] Ensure audio plays/loops/pauses for image reels.
- [ ] Add "Carousel" icon overlay on grid thumbnails.
- [ ] Handle 9:16 aspect ratio consistency.
