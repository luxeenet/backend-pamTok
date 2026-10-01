# Frontend Integration Guide - Reel View Milestones

This guide provides instructions for the frontend team to integrate the new reel view milestone notifications and ensure accurate view tracking.

## 1. View Tracking Lifecycle

The backend logic for `logVideoView` now includes a milestone detection system and automatically excludes the owner's views from their own content.

### Triggering View Logs
To ensure high engagement tracking, the `logVideoView` endpoint should be called in these scenarios:
- **Full Player**: When a video starts playing in the main reel feed.
- **Preview Screen**: **[NEW]** When a video starts playing/looping in a thumbnail or preview screen (e.g., Search, Profile screen previews).

### Ownership Validation (Handled by Backend)
The backend automatically detects if the `userId` in the request body is the same as the `uploaderId` of the video. If they match, the view is logged as "Owner view ignored" and does not increment counts or trigger milestones. **Frontend should still call the API for consistency.**

## 2. API Endpoint: Log Video View

**Endpoint**: `POST /client/video/logVideoView`

**Body Params**:
```json
{
  "userId": "string (optional/null for guests)",
  "videoId": "string (required)",
  "watchSeconds": "number (optional)",
  "isCompleted": "boolean (optional)"
}
```

**Success Response**:
```json
{
  "status": true,
  "message": "View counted and interests updated."
}
```

## 3. Handling Milestone Notifications

When a milestone (5, 10, 100, etc.) is reached, the creator will receive a notification of type `MILESTONE`.

### Notification Object Example
```json
{
  "id": "notification_id",
  "title": "Milestone Reached! 🚀",
  "body": "Congratulations! Your reel just reached 100 views. Keep sharing to grow your audience!",
  "type": "MILESTONE",
  "contentId": "video_id",
  "image": "video_thumbnail_url"
}
```

### Recommended UI/UX Response
- **Real-time**: Ensure the notification appears in the app's notification tray immediately using FCM.
- **Interaction**: Tapping the notification should navigate the user directly to the specific video (`contentId`).
- **Badge Count**: The notification badge count on the "Activity" or "Profile" tab should update automatically.
