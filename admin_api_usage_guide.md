# Admin API Usage Guide - Rich Notifications

This guide explains how to use the new Admin API endpoints to send rich notifications to all users and manage app versions.

---

## 1. Authentication
All admin endpoints require a `key` in the request header (or body/query). This key must match the `secretKey` defined in your `.env` file.

**Header Example:**
```http
key: YOUR_SECRET_KEY
Content-Type: application/json
```

---

## 2. Send Notification to All Users
Use this endpoint to send a custom announcement or update to every user who has a valid FCM token.

- **URL**: `{{baseUrl}}/admin/notification/sendToAll`
- **Method**: `POST`
- **Body Fields**:
    - `title` (Required): The bold text at the top of the notification.
    - `body` (Required): The main message content.
    - `image` (Optional): URL of a rich image to display. (Defaults to a placeholder if empty).
    - `link` (Optional): Deep link or destination URL when clicked. (Defaults to placeholder if empty).

**Example Body:**
```json
{
  "title": "Special Weekend Offer! 🎁",
  "body": "Get 50% extra coins on every purchase this weekend only. Don't miss out!",
  "image": "https://img.freepik.com/premium-photo/gift-box-with-ribbon-bow-bright-background_11100-34.jpg",
  "link": "shortie://coin_plans"
}
```

---

## 3. Add or Update App Version
Adding a new version will **automatically** send a rich notification to all users notifying them that an update is available.

- **URL**: `{{baseUrl}}/admin/version/addVersion`
- **Method**: `POST`
- **Body Fields**:
    - `latestVersion` (Required): e.g., "2.1.0"
    - `platform` (Required): "android", "ios", or "web"
    - `updateMessage` (Optional): Custom message to show in the notification.
    - `androidAppLink` (Optional): Play Store URL.
    - `iosAppLink` (Optional): App Store URL.
    - `isForceUpdate` (Optional): Boolean (true/false).

**Example Body (Android Update):**
```json
{
  "latestVersion": "2.5.0",
  "platform": "android",
  "updateMessage": "V2.5 is here! Experience faster reel loading and new filters.",
  "androidAppLink": "https://play.google.com/store/apps/details?id=com.shortie.app",
  "isForceUpdate": false
}
```

---

## 4. Get Current Versions
- **URL**: `{{baseUrl}}/admin/version/getVersions`
- **Method**: `GET`
- **Response**: Returns the current version settings for all platforms.
