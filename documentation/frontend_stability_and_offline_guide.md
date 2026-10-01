# 🛠️ Frontend Integration Guide: Stability, Offline Caching & Auto-Sync

This guide outlines advanced frontend strategies for the **Shortie** app to ensure content stability, offline availability, and seamless recovery from network interruptions.

---

## 🔝 1. Home Button Refresh & UX

To ensure users always see fresh content when clicking the **Home** icon:
- **Action**: If the user is already on the Home/Feed screen, a second click on the Home button should:
  1. Scroll the list/feed to the very top (index 0).
  2. Trigger a pull-to-refresh style data fetch from `/getAllVideos?start=1&limit=20`.
- **Why**: This provides a "hard refresh" mechanism common in premium social apps (like Instagram/TikTok).

---

## 📽️ 2. Offline Video Caching (Watch History)

Users should be able to watch previously loaded content even when the internet is gone.

### A. Metadata Caching
- **Implementation**: Use a local database (e.g., `sqflite` or `hive`) to store the JSON responses from `/getAllVideos`.
- **Strategy**: 
  - When fetching videos, save the entire list to the local DB.
  - On app launch or offline, load from the local DB first before attempting a network request.

### B. File Caching (Video & Images)
- **Implementation**: Utilize a cache manager (e.g., `flutter_cache_manager`) for `videoUrl` and `videoImage`.
- **Strategy**:
  - Automatically download and cache the current video and the next 1-2 videos in the feed.
  - Set a cache expiration (e.g., 7 days) or a size limit to avoid overusing user storage.

---

## 🔄 3. Internet Backup & Auto-Refresh

The app must automatically detect when the internet returns and restore functionality.

### A. Connectivity Listener
Use a connectivity plugin to listen for status changes:
```dart
import 'package:connectivity_plus/connectivity_plus.dart';

Connectivity().onConnectivityChanged.listen((ConnectivityResult result) {
  if (result != ConnectivityResult.none) {
    // Internet is back!
    _onInternetRestored();
  }
});
```

### B. Recovery Actions
- **Feeds**: Trigger a "Silent Refresh" (fetch new data in the background and show a "New Posts Available" toast instead of jumping the UI).
- **Socket Recovery**: Re-initialize socket connections immediately to ensure real-time events start flowing again.

---

## 💬 4. Offline Chat & Message Sync

Chats are often the most frustrating part of internet loss.

### A. Local History
- **Implementation**: Store all chat messages fetched via `/getOldChat` in a local relational database.
- **Query**: When opening a chat room, load messages from the local DB first.
- **Pagination**: As the user scrolls up, fetch more from the local DB. If the local DB is exhausted, then fetch from the backend.

### B. Unsent Messages (Outbox Pattern)
- **Problem**: User sends a message while offline.
- **Solution**:
  1. Save the message to the local DB with a `status: "pending"` or `isSynced: false` flag.
  2. Show it in the UI with a "sending..." or "waiting for network" icon.
  3. When the **Connectivity Listener** detects internet recovery, immediately trigger a background worker to POST all unsynced messages to `/createChat`.

---

## 🩹 5. Error Handling & Placeholders

- **Offline Overlays**: If the internet is gone and no cached content exists, show a beautiful "Offline Mode" screen with a "Retry" button.
- **No Content Gone**: Never "wipe" the UI when internet is lost. Keep showing the last cached state.

---

## ⚡ 6. Optimistic UI (Zero Latency Reflection)

For key social interactions, the UI must reflect the change **immediately** without waiting for the backend response.

### A. Reel Likes
- **Immediate Action**: Toggle the heart icon and increment the count locally.
- **Background**: POST to `/likeOrDislikeOfVideo`.
- **Consistency**: Use the `isLike: true/false` returned by the backend to confirm the final state. If the request fails, rollback the UI silently or with a non-intrusive toast.

### B. Follow Button (Reels Feed)
- **Problem**: Users click follow at the bottom of a reel and expect it to "stick" immediately.
- **Implementation**:
  1. Instantly change "Follow" -> "Following".
  2. Increment the total followers count in the user's local model.
  3. Send the API request in the background.

---

## 📡 7. Online Restoration & Auto-Refresh

The app must be proactive when the user regains connectivity.

- **Messaging Refresh**: If the user is on the chat screen when internet returns, immediately call `/getOldChat` to pull messages missed during the offline period.
- **Outbox Processing**: The dedicated `Outbox` worker must immediately flush all pending Likes and Follows to the server.

---

> [!TIP]
> **Pro Guard**: See the full [Frontend Offline & Optimistic UI Master Guide](./frontend_offline_and_optimistic_ui_guide.md) for detailed Dart code snippets and the Outbox pattern implementation.
