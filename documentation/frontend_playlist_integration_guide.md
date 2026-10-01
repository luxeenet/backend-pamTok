# Frontend Integration Guide: Playlists & Monetization

This guide outlines how to integrate the new Playlist and Coin-based monetization features into the frontend.

## 1. Playlist Management

### Create Playlist
**Endpoint**: `POST /client/playlist/create`
**Headers**: `key: <your_access_key>`
**Body (Multipart Form Data)**:
- `title`: String (Required)
- `description`: String (Optional)
- `coins`: Number (Price to unlock entire playlist)
- `image`: File (Cover image)
- `userId`: Query Param

### Update Playlist
**Endpoint**: `PATCH /client/playlist/update`
**Query Params**: `playlistId`
**Body (Multipart Form Data)**: `title`, `description`, `coins`, `image`

### Delete Playlist
**Endpoint**: `DELETE /client/playlist/delete`
**Query Params**: `playlistId`

---

## 2. Uploading Video to Playlist

When uploading a video using the standard `/client/video/uploadvideo` endpoint, you can include:
- `playlistId`: ID of the playlist to add the video to.
- `coins`: Individual price for this video.

**Note on Classification**: Videos uploaded to a playlist are automatically marked as **Normal Videos** (`isReel: false`). For full details on Video vs Reel classification and duration limits, see the [Video & Reel Classification Guide](file:///c:/Users/news/live/Shortie/Source%20Code/admin/backend/documentation/frontend_video_reel_classification_guide.md).

---

## 3. Feed Integration (Monetization)

The `GET /client/video/getAllVideos` (For You feed) now returns additional metadata:
- `isLocked`: Boolean. If `true`, the video is behind a paywall.
- `coins`: Number. Price to unlock this video.
- `playlistId`: ID of the playlist (if any).
- `isPlaylistPurchased`: Boolean. If `true`, the user has unlocked the entire playlist.

### Lock UI Logic:
```javascript
if (video.isLocked) {
  // Show blurred preview or "Pay X Coins to Watch" overlay
} else {
  // Play video normally
}
```

---

## 4. YouTube-like Scroll Page (Playlist Details)

To show the playlist's videos in order:
**Endpoint**: `GET /client/playlist/details`
**Query Params**: `playlistId`, `userId` (Optional)

**Response Structure**:
```json
{
  "status": true,
  "data": {
    "_id": "...",
    "title": "Playlist Title",
    "coins": 50,
    "isPurchased": false,
    "videos": [
      {
        "_id": "...",
        "caption": "...",
        "isLocked": true,
        "playlistOrder": 1
      },
      ...
    ]
  }
}
```

---

## 5. Purchasing Flow

### Purchase Individual Video
**Endpoint**: `POST /client/playlist/purchaseVideo`
**Query Params**: `userId`, `videoId`

### Purchase Entire Playlist
**Endpoint**: `POST /client/playlist/purchasePlaylist`
**Query Params**: `userId`, `playlistId`

---

## 6. History & Earnings
Purchases are recorded in the user's coin history. Creators receive 100% of the coins (no platform commission).
- History Type `10`: Playlist Purchase
- History Type `11`: Video Watch Purchase
## 7. UI/UX & Structural Suggestions

### Architecture Change: The Unified Home
As requested, the app navigation follows a dual-feed structure, but with Reels integrated into the discovery phase:
- **Home (Default)**: A YouTube-style discovery feed. Use `GET /client/video/getAllVideos?isPlaylist=true`.
- **Reels**: The dedicated full-screen vertical scroll feed. Use `GET /client/video/getAllVideos?isPlaylist=false`.

> [!IMPORTANT]
> - **Home Feed (`isPlaylist=true`)**: Now returns BOTH Normal Videos and Reels.
> - **Reels Feed (`isPlaylist=false`)**: Still returns ONLY Reels.
> - **Handling Reels in Home**: If a video object has `isReel: true` in the Home feed, the UI should mark it as a "Reel" (e.g., with a Reel icon or vertical thumbnail) and navigate the user to the **Reels Screen** when clicked.

### YouTube-style Home UI (Premium Design)
1. **Hybrid Thumbnail Grid**: 
   - Normal Videos (`isReel: false`): Display in 16:9 or 4:3 aspect ratio.
   - Reels (`isReel: true`): Display in a distinct 9:16 vertical card, potentially marked with a "Reels" label/icon in the corner.
2. **Playlist Visuals**: 
   - Use a **"Stack" effect** (layered images) to visually distinguish a Playlist from a single Video.
   - Show the `videoCount` badge on the bottom-right of the playlist card.
3. **Monetization Badges**:
   - For locked content (`isLocked: true`), show a sleek **Gold Coin Badge** on the top-right of the thumbnail.
   - Display the price clearly (e.g., "50 🪙").
4. **Glassmorphism Overlay**: Use semi-transparent dark overlays for video duration and metadata to keep the look premium and modern.
5. **Shimmer Loading**: Use skeleton loaders that match the YouTube grid layout for a smooth initial load.

### Navigation Logic (Home Click)
- **If `isReel == false`**: Navigate to the **YouTube-like Scroll Page** (standard player with playlist/comments below).
- **If `isReel == true`**: Navigate to the **Reels Screen** (full-screen vertical auto-playing feed) and auto-scroll to the selected reel.

### YouTube-like Scroll Page (Playback View)
1. **Primary Player**: Large video player at the top (or center).
2. **Playlist Sidebar/Bottom List**:
   - Show the current video highlighted.
   - Show upcoming videos in the playlist.
   - For locked videos in the list, show a **Lock Icon**.
3. **Monetization UX**:
   - When a user clicks a locked video, show a **Premium Bottom Sheet** with:
     - "Unlock this Video (X Coins)"
     - "Unlock Entire Playlist (Y Coins) - Best Value!"
   - Use smooth spring animations for the bottom sheet.

### Reels UI (Vertical Feed)
- Maintain the full-screen experience.
- When a video is locked, overlay a **Blur Effect** with a "Pay to Watch" button in the center.
- Show the playlist name (if applicable) above the caption, which users can click to open the YouTube-style playlist details.

## 8. Frontend Logic Flow (Purchase)
1. **Check Status**: On feed load, check `isLocked`.
2. **Action**: If user clicks "Play" on a locked video:
   - Call `POST /client/playlist/purchaseVideo` (or `purchasePlaylist`).
   - On success (200), update local state `isLocked = false` and `isPurchased = true`.
   - Deduct coins from local user wallet state for an **Optimistic UI update**.
3. **Socket Sync**: (Optional) Use sockets to refresh coin balance across the app.

## 9. Multi-Video Playlist Upload Flow

To provide a seamless experience for creators uploading multiple videos into a playlist, follow this 3-step workflow:

### Step 1: Create Playlist Metadata
Before uploading videos, create the playlist container to obtain a `playlistId`.

- **Action**: Open "Create Playlist" Modal/Page.
- **Fields**: Title, Description, Cover Image, and **Playlist-level Price** (Coins).
- **API**: `POST /client/playlist/create`
- **Result**: Store the returned `data._id` as your `playlistId`.

### Step 2: Batch Upload Videos
Once you have the `playlistId`, allow the user to select multiple files.

- **Action**: Use a `FormData` object for each video.
- **Fields**:
    - `videoUrl`: The video file.
    - `userId`: Creator's ID.
    - `playlistId`: The ID from Step 1.
    - `coins`: (Optional) Individual price for this specific video.
    - `isReel`: Set to `false`. **Important**: This allows videos up to **30 minutes** in length.
- **Parallelism**: For a premium experience, upload up to 3 videos simultaneously.

### Step 3: Finalize & Processing
Show a "Processing" state for each video. The backend processes multi-resolution versions in the background.

- **Frontend Logic**: 
    - Use `isProcessing: true` (returned in upload response) to show a "Transcoding..." label.
    - Allow the user to leave the page; the playlist will populate as videos finish.

---

## 10. Premium Upload UX/UI Suggestions

To wow the user, the "Create Playlist" interface should feel like a professional studio.

### Visual Style: "The Creator Studio"
- **Background**: Deep charcoal/black with subtle mesh gradients (Indigo/Purple).
- **Cards**: High-transparency Glassmorphism (Background blur: 20px) with thin white borders (0.5px, 0.1 opacity).
- **Typography**: Inter or Outfit (Bold for headings, light for descriptions).

### Component: The Multi-Upload Wizard
1. **The Drop Zone**:
   - A large dashed-border area with a 3D "Upload" icon.
   - When files are hovered, the border glows with a "Gold/Neon" pulse.
2. **Dynamic Queue List**:
   - Instead of a simple list, show a **Scrollable Grid of Cards**.
   - Each card shows a "Video Preview" (or generic placeholder) and a **Circular Progress Ring**.
   - **Status Badges**: `Uploading (45%)` -> `Transcoding (Waiting)` -> `Ready`.
3. **Smart Monetization Toggle**:
   - A sleek "Premium Content" switch.
   - When turned on, use a slide animation to reveal the "Coins" input field with a gold coin icon that rotates on focus.

### Interactive Micro-Animations
- **Success Pop**: When a video finish uploading, show a small "Green Check" with a particle burst (confetti).
- **Hover Depth**: Use `transform: scale(1.02)` and `box-shadow` on video cards in the upload queue.
- **Smooth Reordering**: Implement "Drag-and-Drop" for videos within the playlist queue using a library like `Reorder.js` or `Framer Motion`.

### Empty State
- If no videos are added, show a "Your Playlist is Empty" 3D illustration with a "Start Adding Magic" call-to-action button.

---

## 11. Error Handling & Edge Cases
- **Network Interruption**: Implement "Resume Upload" logic if using a library like TUS, or simply show a "Retry" button on the specific video card.
- **Invalid Format**: Show a "Red Alert" toast if the user selects a non-video file.
- **Coin Limit**: Validate that `coins` is a positive integer before submission.

---

## 12. Frontend Implementation Checklist

Use this list to ensure your implementation meets the "Premium" standard:

- [ ] **Optimistic UI**: When a video is uploaded, show it in the list immediately with a "Processing" overlay before the server confirms transcoding is complete.
- [ ] **Aspect Ratio Consistency**: Ensure the cover image and video thumbnails maintain a consistent 16:9 or 9:16 ratio depending on your design.
- [ ] **Coin Animation**: When a user purchases a playlist, play a "Coins Flying" animation from the user's wallet to the creator's profile.
- [ ] **Glassmorphism**: Ensure all overlays (badges, progress bars, descriptions) use `backdrop-filter: blur()`.
- [ ] **Batch Upload Handling**: Prevent the user from closing the app/page while an upload is in progress, or implement a background service (for mobile apps).
- [ ] **Monetization Feedback**: Clearly distinguish between "Locked" and "Unlocked" content using color (Gold for locked, White/Green for unlocked).
- [ ] **Professional Studio Layout**: Ensure the creator panel uses a dark, high-contrast theme for a premium feel.
- [ ] **Deep Linking**: Use the `shareLink` returned by the API for sharing playlists so they open directly in the app.
