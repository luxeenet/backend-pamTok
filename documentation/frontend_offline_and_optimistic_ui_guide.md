# 🚀 Shortie: Frontend Offline & Optimistic UI Master Guide

This guide defines the "Sync-First" architecture for the Shortie app. The goal is zero perceived latency for user actions and robust functionality during network interruptions.

---

## 🧠 1. The "Sync-First" Mindset
In a premium app like Shortie, the UI should **never wait for the network**.
- **Rule 1**: Update the UI immediately (Optimistic UI).
- **Rule 2**: Save to Local DB (Persistence).
- **Rule 3**: Sync with Backend (Outbox Pattern).

---

## 🔥 2. Optimistic UI Implementation

### A. Liking a Reel
When a user double-taps or clicks "Like", reflect it instantly.

**Logic Flow:**
1.  **Immediate**: Update local state (`video.isLike = true`, `video.likeCount++`).
2.  **Local Store**: Update the video record in SQLite/Hive.
3.  **API Call**: Send POST to `/likeOrDislikeOfVideo`.
4.  **Failure Branch**: If the API returns an error or times out, toggle the state back and show a subtle "Action Failed" toast.

**Dart Example:**
```dart
void toggleLike(Video video) async {
  final originalIsLike = video.isLike;
  final originalCount = video.likeCount;

  // 1. Optimistic Update
  setState(() {
    video.isLike = !video.isLike;
    video.likeCount += video.isLike ? 1 : -1;
  });

  try {
    final response = await api.likeVideo(video.id);
    if (!response.status) throw Exception("Update failed");
    // 2. Success: Keep new state. Maybe sync with backend isLike value.
  } catch (e) {
    // 3. Rollback on failure
    setState(() {
      video.isLike = originalIsLike;
      video.likeCount = originalCount;
    });
    showErrorSnackBar("Unable to sync like. Try again.");
  }
}
```

### B. Follow/Unfollow Button
The "Follow" button at the bottom of Feed Reels must follow the same pattern.

---

## 📦 3. The Offline Outbox Pattern
Actions must be guaranteed even if the app is closed or offline.

1.  **Queue**: Create an `Outbox` table in SQLite: `(id, endpoint, payload, timestamp, retryCount)`.
2.  **Add**: Instead of direct API calls, actions that *change state* (Likes, Follows, Sending Messages) should be written to the Outbox if the initial attempt fails.
3.  **Process**: A background worker/Connectivity listener processes this queue when `online`.

---

## 💬 4. Messaging & Auto-Refresh
Messages must resume immediately upon network restoration.

### A. Reliable Sending
When sending a message:
1.  Append it to the local chat list with a `status: sending` property.
2.  Attempt Socket emit/API post.
3.  On network return, the Outbox processor ensures it is delivered.

### B. Auto-Refresh Logic
Use a `ConnectivityListener` to trigger a re-sync of active chat topics.

```dart
Connectivity().onConnectivityChanged.listen((ConnectivityResult result) {
  if (result != ConnectivityResult.none) {
    // 1. Process Outbox (Send pending likes/messages)
    OutboxProcessor.syncAll();
    
    // 2. Refresh Active Chat
    // Force a fetch of /getOldChat for the current active room to get messages
    // missed while disconnected.
    if (activeChatRoomId != null) {
      chatController.refreshCurrentRoom();
    }
    
    // 3. Global Badge Sync
    badgeController.fetchBadgeCounts();
  }
});
```

---

## 📡 5. Backend Reference Guide
- **Like Response**: `/likeOrDislikeOfVideo` returns `{ status: true, isLike: bool }`. Match your local state to this.
- **Follow Response**: `/followUnfollowUser` returns `{ status: true, isFollow: bool }`.
- **Chat Real-time**: The backend uses Socket.io. Ensure the `on("message")` listener is re-established immediately after reconnection.

---

## 🔄 6. The Reconnection Protocol (CRITICAL)
When the internet connection is restored, the app must perform a "Catch-up" to avoid missing messages.

### Step-by-Step Logic:
1.  **Transport Level**: Re-establish the Socket.io connection.
2.  **Room Re-entry**: Immediately emit `join` and `registerUser` with the `userId`.
3.  **Inbox Sync**: Call `/getChatList` to refresh the main conversation list and unread counts.
4.  **Active Chat Catch-up**: 
    - If the user is currently looking at a chat, call `/getOldChat` with the `sinceId` of the last message in the local store.
    - Append the returned messages to the UI.
5.  **Outbox Flush**: Process and send any messages queued in the local `Outbox` table.

### Catch-up API Usage:
```dart
// Example: Fetch only missed messages
final lastMsgId = localDb.getLastMessageId(topicId);
final response = await api.getOldChat(
  senderUserId: myId,
  receiverUserId: otherId,
  sinceId: lastMsgId // NEW: Backend now supports this!
);
```

---

## 📊 7. Messaging State Machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Sending: User types + Send
    Sending --> OptimisticUI: Local Save
    OptimisticUI --> Outbox: Network Fail
    OptimisticUI --> Sent: Socket Ack / API Success
    Outbox --> Reconnecting: Internet Returns
    Reconnecting --> Syncing: Process Outbox
    Syncing --> Sent: Success
    Sent --> Delivered: Server Ack (Status 2)
    Delivered --> Read: Recipient Opens (Status 3)
```

---

> [!IMPORTANT]
> **Data Integrity**: Always use the unique ID generated by the backend. Use a temporary local ID for optimistic messages, then replace it with the backend ID once synced.

> [!IMPORTANT]
> **Chat List Stability**: The `/getChatList` endpoint should be treated as the source of truth for the inbox. Always call it on app resume and network restoration.

> [!TIP]
> **Batch Sync**: If many chats are active, prioritize syncing the "Active" chat first, then the background list.
