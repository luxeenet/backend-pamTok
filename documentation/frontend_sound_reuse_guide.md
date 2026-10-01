# Frontend Integration Guide: Reel Sound Reuse

This guide explains how to implement the "Use This Sound" feature in the PamTok/Shortie mobile application, allowing users to create new reels using audio from existing videos.

## 1. Reel View: Sound Icon & Info
On each reel in the feed, display a rotating sound icon (usually at the bottom right) or a sound title button.

### UI Component:
- **Sound Icon**: A rotating disc or music note icon.
- **Action**: When clicked, it should open a "Sound Detail" bottom sheet or navigate to a sound-specific page.

## 2. Sound Detail View (New)
This view displays information about the sound used in the reel.

### Header:
- Display `songTitle` and `singerName`.
- Note: When an audio is reused (i.e. original sound), the API now automatically returns the exact name of the original creator in the `songTitle` and `singerName` fields. The frontend can simply render these fields directly without any extra string manipulation.

### Primary Action:
- **Button**: `Use This Sound`
- **Icon**: Camera/Video icon.
- **Action**: 
    1. Download or Cache the audio from the current reel's `videoUrl`.
    2. Navigate the user to the Reel Creation/Record screen.
    3. Pass the `originalVideoId` (the `_id` of the video they are reusing the sound from) to the creation screen state.

## 3. Reel Creation Flow
When the user records or uploads a reel using a reused sound:

1.  **Audio Overlay**: The app should play the selected audio during recording.
2.  **Mute Microphone**: Optionally mute the microphone if the user is strictly reusing the audio, or allow mixing.

## 4. API Integration: Uploading the Reel
When the user finishes creating the reel and clicks "Post", include the `originalVideoId` in the `uploadvideo` multipart request.

### API Endpoint:
`POST /client/video/uploadvideo?userId={userId}`

### Multipart Body Parameters:
| Key | Type | Description |
| :--- | :--- | :--- |
| `videoUrl` | File | The video file (MP4). |
| `videoTime` | Number | Duration in seconds. |
| `caption` | String | User's caption. |
| `originalVideoId` | String | **[NEW]** The ID of the reel whose sound is being reused. |
| `isAd` | Boolean | (Existing) |
| `hashTagId` | String | (Existing) |

## 5. Notification Handling (Deep Linking)
The backend now sends a notification of type `REUSED_SOUND` to followers.

### Notification Payload:
```json
{
  "type": "REUSED_SOUND",
  "contentId": "new_video_id",
  "title": "New Sound Variant! 🎵",
  "body": "User X just used a sound from a reel you might know."
}
```

### Required Action:
- Clicking this notification should navigate the user directly to the new Reel (`contentId`).
- Prioritize this reel in the local feed state if possible.

## 6. Feed Priority
The `getAllVideos` API now returns a `score` field. Ensure the feed is sorted by this score if you are implementing custom client-side sorting, although the API already returns them in ranked order.

---
**Status**: Backend implemented and ready for testing.
**Target Build**: v2.4.0+
