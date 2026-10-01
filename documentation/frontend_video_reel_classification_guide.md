# Frontend Integration: Video vs Reel Classification

This guide explains how to correctly upload content as either a **Normal Video** or a **Reel**, how duration limits are enforced, and how to implement the **Reel Mark** in the UI.

---

## 1. Upload Parameters

When calling `POST /client/video/uploadvideo`, use the `isReel` field to specify the content type.

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `isReel` | Boolean | `true` | `true` = Reel (Vertical, Short) <br> `false` = Normal Video (Standard) |

### **Classification Logic (Backend Rules)**
1. **Explicit Choice**: The backend follows the `isReel` flag sent from the UI.
2. **Default Behavior**: If `isReel` is missing, the backend defaults to `true` (Reel) unless a `playlistId` is provided.
3. **Playlist Overwrite**: If a `playlistId` is provided, the content is **always** marked as a Normal Video (`isReel: false`).

> [!IMPORTANT]
> The backend now automatically treats old/existing videos as Reels if they are not part of a playlist. This ensures all your legacy content is correctly categorized.

---

## 2. Admin-Controlled Duration Limits

Duration limits are managed in the Admin Panel:

- **Reels (`isReel: true`)**: Limited by the `durationOfShorts` admin setting (e.g., 2 minutes).
- **Normal Videos (`isReel: false`)**: Limited by the `durationOfVideo` admin setting (e.g., 30 minutes).

---

## 3. The "Reel Mark" (UI Requirement)

To provide a premium experience, all Reels displayed in the **Home Feed** (Mixed Content) or **Search Results** must have a visual "Reel Mark" on their thumbnail.

### **UI Implementation Logic**
- **Condition**: Only show the mark if `isReel == true`.
- **Placement**: Bottom-left corner of the video thumbnail.
- **Visuals**: Use a "Reels" icon (film strip or play button in a square) with a subtle semi-transparent background.

### **Example (Flutter - Pseudo Code)**
```dart
Stack(
  children: [
    VideoThumbnail(url: video.videoImage),
    if (video.isReel)
      Positioned(
        bottom: 8,
        left: 8,
        child: Container(
          padding: EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: Colors.black.withOpacity(0.5),
            borderRadius: BorderRadius.circular(4),
          ),
          child: Icon(Icons.movie_creation_outlined, color: Colors.white, size: 16),
        ),
      ),
  ],
)
```

---

## 4. Navigation & Feed Integration

Use the `isReel` flag to decide which player/UI to show.

### **UI Selection Logic**
- **If `isReel == true`**:
    - Show in vertical 9:16 aspect ratio.
    - On click, navigate to the **Full-Screen Reels Player**.
- **If `isReel == false`**:
    - Show in standard 16:9 or 4:3 aspect ratio.
    - On click, navigate to the **YouTube-style Detail Page** (Video player with description/comments below).

---

## 5. Notification Behavior
The backend automatically sends different notifications:
- `isReel: true` -> "New Reel! 🎬"
- `isReel: false` -> "New Video! 🎥"
