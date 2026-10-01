# Frontend Integration Guide - Live Streams in Algorithm Feed

This guide documents how to handle active Live Stream items injected into the Algorithm/Reels Feed (`/client/video/getAllVideos`).

## 1. Item Identification

Live items are identified by a discriminator flag in the response data:

```json
{
  "_id": "65e...", 
  "userId": "65e...",
  "videoUrl": "https://...", 
  "isLiveStream": true,  // <-- USE THIS FLAG
  "viewCount": 120,      // Current viewers
  "totalLikes": 450,     // Total hearts received
  "totalComments": 85,    // Total chat messages
  "viewerEntryCost": 10,  // entry fee in coins
  "speakerEntryCost": 50, // speaker fee in coins
  "liveHistoryId": "65e..."
}
```

## 2. UI Exceptions (Conditions)

When `isLiveStream == true`:

*   ❌ **DO NOT PLAY** The video stream in the feed.
*   ✅ **DISPLAY** The creator's profile image (`videoImage` or `userImage`) instead of video.
*   ❌ **DO NOT SHOW** Download button/option.
*   ❌ **DO NOT SHOW** "Save for Watch Later" button/option.
*   ✅ **SHOW** Interactions: Likes, Comments, Views (Current viewers).

## 3. Floating Button & Navigation

For Live items, render a **Floating Action Button** (using the animation techniques from the Live View page).

### On Button Click Action:
Before entering the Live space, the app **MUST** check entry conditions just like joining via the Live Feed:

1.  **Check Entry Fee**:
    *   If `viewerEntryCost > 0`, trigger the confirmation dialog (`confirmPay` logic with `Socket.io` or prior joining endpoint).
2.  **Navigate**:
    *   If fees are verified/free, route to the **Live Streaming View** using `liveHistoryId` and `userId`.

> [!IMPORTANT]
> The stream should treat the continuous stream URL provided in `videoUrl` for pre-buffering (if using HLS/m3u8), but full interaction requires joining the Live Socket context.
