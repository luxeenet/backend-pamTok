# Frontend Integration Guide: Image Reel Stability & Audio Attribution

This guide details the necessary frontend fixes for resolving the infinite loading/crash issue on image reels and ensuring correct audio attribution for reused sounds.

---

## 1. Fixing Image Reel Crash & Infinite Loading

### The Issue
Image reels (type: `image_carousel`) often crash or enter an infinite loading state after a view is counted. This is primarily caused by two factors:
1.  **Video Player Interaction**: The frontend attempts to call `.play()` or `.pause()` on a `VideoPlayerController` that does not exist for image reels.
2.  **State Corruption (Socket Updates)**: After calling `/logVideoView`, the backend emits a `video:updateCount` event. If the frontend replaces the entire video object with this partial update (which only contains `viewCount`), it loses the `type: "image_carousel"` field, causing the UI to default to a Video Player and hang.

### Required Fixes
-   **Safe State Updates**: When receiving a view count update (via API response or Socket), **DO NOT** replace the entire video object. Instead, only update the `viewCount` and `formattedViewCount` fields.
    ```dart
    // Example in Flutter (GetX/Provider)
    socket.on("video:updateCount", (data) {
      var reel = reels.firstWhere((r) => r.id == data["videoId"]);
      if (reel != null) {
        reel.viewCount = data["viewCount"]; // Update only specific fields
        reel.formattedViewCount = data["formattedViewCount"];
      }
    });
    ```
-   **Conditional Media Initialization**: Ensure your `ReelsWidget` or `ShortsCell` checks the `type` before initializing any video controller. For `image_carousel`, skip video setup and set `isVideoLoading = false` immediately.
-   **Immediate View Counting**: For image reels, the view must be counted **immediately** upon reaching the reel (same as impressions/reach). 
    - **Do not wait** for a timer or threshold.
    - Call the `/logVideoView` API as soon as the image reel comes into focus.
    ```dart
    if (video.type == "image_carousel") {
      logVideoView(videoId: video.id, watchSeconds: 0, isCompleted: true);
    }
    ```

---

## 2. Audio Attribution (Original Creator)

### The Requirement
When a user creates a reel using audio from another reel, the attribution label must show the **original creator's name**, not the current reel's creator.

### Backend Updates (Applied)
The backend has been updated to provide standardized, ready-to-use fields in the `/getAllVideos` and `/videosOfUser` responses:

| Field | Updated Behavior |
| :--- | :--- |
| `audioName` | Now returns **"Original Sound - @username"** (where @username is the original creator). |
| `audioArtist` | Returns the **Original Creator's username** (or Singer name for library songs). |
| `singerName` | Returns the **Original Creator's username** (fallback for older UI components). |
| `songTitle` | Same as `audioName`. |

### Required Fixes
-   **Update UI Labels**: Simply use `video.audioName` and `video.audioArtist` in your music label widgets. The backend now ensures these strings contain the correct attribution even for reused sounds.
    ```dart
    // UI Label Example
    Text("${video.audioName}") // Displays: "Original Sound - @original_user"
    Text("${video.audioArtist}") // Displays: "original_user"
    ```

---

---

## 3. Automatic Audio Playback for Image Reels

### The Requirement
Image reels must play their associated audio (song or original sound) automatically when they appear in the feed, just like video reels.

### Implementation Logic
Since image reels do not use the `VideoPlayerController`, you must use a dedicated **Audio Player** (e.g., `audioplayers` or `just_audio`) to handle the sound.

- **Audio Source**:
    - If `songId` is NOT null: Use **`video.songLink`**.
    - If `originalVideoId` is NOT null: Use **`video.originalVideoUrl`**.
    - If `isOriginalSound` is true and it's an image reel: Use **`video.videoUrl`** (this field now contains the uploaded audio file).
- **Playback Control**:
    - **Play**: Start the audio when the PageView index matches the reel's index.
    - **Stop/Pause**: Stop the audio when the user swipes to another reel or leaves the page.
    - **Looping**: Ensure the audio is set to loop.

```dart
// Logic for Image Reel Audio
if (video.type == "image_carousel") {
  String? audioUrl = video.songLink ?? video.originalVideoUrl;
  if (audioUrl != null && audioUrl.isNotEmpty) {
    audioPlayer.play(UrlSource(audioUrl));
    audioPlayer.setReleaseMode(ReleaseMode.loop);
  }
}
```

---

## 4. Verification Checklist
- [ ] Swiping through the feed: Image reels show the "Original Sound - @original_creator" label.
- [ ] **Audio Playback**: Image reels start playing audio immediately upon focus.
- [ ] **Audio Cleanup**: Sound stops correctly when swiping away from an image reel to a video reel.
- [ ] **View counting**: For image reels, the count increments **immediately** upon reach without waiting for a timer.
- [ ] Image reels never attempt to initialize a `VideoPlayerController`.
