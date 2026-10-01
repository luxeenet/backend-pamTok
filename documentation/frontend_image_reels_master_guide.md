# Master Guide: Image Reels (Carousel) Integration

This master guide covers everything needed for the frontend to support the new **Image Carousel Reels** feature, including uploading, feed display, and preview logic.

> [!CAUTION]
> **INFINITE LOADING BUG**: If your reels show a loading spinner forever, read the [Loading Fix Guide](file:///c:/Users/news/live/Shortie/Source%20Code/admin/backend/documentation/frontend_image_reel_loading_fix.md). This happens when the app waits for a video controller to initialize for an image-based reel.


---

## 1. Uploading Image Reels

### Endpoint & Setup
- **URL**: `POST /uploadvideo?userId=[USER_ID]`
- **Content-Type**: `multipart/form-data`

### Multipart Fields
| Field Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `images` | `File[]` | Yes | **Array of images.** Append all images to this same key. |
| `type` | `String` | Yes | Must be `image_carousel`. |
| `caption` | `String` | No | Caption text (supports #hashtags and @mentions). |
| `originalVideoId` | `String` | No | If reusing audio from another reel, pass its ID here. |

> [!IMPORTANT]
> **DO NOT** send separate requests for each image. All images must be bundled into a single POST request using the `images` key as an array.

---

## 2. Displaying in Reels Feed

The backend returns `type: "image_carousel"` for these items.

### Identification
```json
{
  "_id": "...",
  "type": "image_carousel",
  "images": ["url1", "url2", "url3"],
  "videoImage": "thumbnail_url",
  "songTitle": "Audio Name",
  "singerName": "Artist Name"
}
```

### Feed UI Requirements
1. **Swipeable Container**: Use a horizontal pager (9:16 aspect ratio).
2. **Audio Handling**: 
   - Auto-play and loop audio if present.
   - **IMPORTANT**: If the reel has no audio metadata (`songId` and `originalVideoId` are null), hide the audio profile icon and music name label.
3. **Indicators**: Show a pagination indicator (e.g., dots or `1/3`).
4. **Interactions**: Tapping the screen should Toggle Play/Pause for the **audio** (if present).
5. **Standard Engagement**: Like, Comment, Share, Gift, and Profile clicks **MUST** remain exactly the same as a video reel. The sidebar and overlay UI should be identical.

---

## 3. Reel Preview (Grid / Profile)

To ensure a premium look in the profile grid or search results:

1. **Cover Image**: Use the `videoImage` field as the grid thumbnail.
2. **Carousel Icon Overlay**: Overlay a "stack" or "multiple images" icon in the top-right corner of the grid item to indicate it's a carousel.
3. **Deep Linking**: When a grid item is tapped, navigate to the Reels Feed and scroll to this specific `_id`. The feed will then handle the carousel rendering.

---

## 4. Audio Attribution Logic

When a user creates an image reel by reusing a sound:
- **Upload**: Pass `originalVideoId` in the multipart form.
- **Display**: The backend automatically populates `songTitle` and `singerName` with the original creator's info. Just render these fields directly.

---

## 5. Technical Performance Tips

- **Caching**: Use a caching library for the `images` array to prevent flickering during swipes.
- **Preloading**: While the user is on Image 1, start pre-fetching Image 2 and Image 3 in the background.
- **Aspect Ratio**: All images are processed by the backend to be 9:16. Use `BoxFit.cover` (Flutter) or `CenterCrop` (Android/iOS) for a seamless full-screen experience.

---

## 6. Troubleshooting

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| **Infinite Spinner** | App is waiting for `videoController.initialize()`. | Branch logic by `type`. Skip video init for carousels. |
| **Audio not playing** | Music only plays via VideoPlayer. | Use a separate `AudioPlayer` or global `SoundManager` for image reels. |
| **Images look blurry** | Using `videoImage` instead of `images` array. | `videoImage` is only for the thumbnail. Use the `images` array for the carousel. |

For detailed code fixes, see: [Frontend Troubleshooting: Loading Fix](file:///c:/Users/news/live/Shortie/Source%20Code/admin/backend/documentation/frontend_image_reel_loading_fix.md)

