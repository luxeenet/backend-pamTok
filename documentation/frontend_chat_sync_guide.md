# Frontend Chat Synchronization & Search Guide

This guide explains how to integrate the real-time chat list and search functionality into the frontend to ensure a seamless and responsive user experience.

## 1. Real-time Synchronization (Socket.io)

The backend uses Socket.io to notify clients of changes in the chat list. You MUST listen to these events to update the UI without requiring a manual refresh.

### Key Events

| Event Name | Scope | Purpose |
| :--- | :--- | :--- |
| `refreshChatList` | Global Room | Triggered when a chat is resumed, a new message arrives, or a chat is accepted. **Action:** Refetch the inbox list or append the new/updated item. |
| `messageRequest` | Global Room | Triggered when a new message request is received. **Action:** Increment the pending requests badge and update the requests list. |
| `chatAccepted` | Global Room | Triggered when a pending request is accepted by either party. **Action:** Move the chat from 'Requests' to 'Main Inbox'. |
| `chatDeleted` | Global Room | Triggered when a chat topic is deleted. **Action:** Remove the chat from the local list. |

### Implementation Example (Flutter/Dart)

```dart
// Listen to global room events
socket.on('refreshChatList', (data) {
  print("Refreshing chat list...");
  fetchChatList(isRefresh: true);
});

socket.on('messageRequest', (data) {
  print("New message request received!");
  updateRequestBadge();
  fetchRequestList();
});
```

## 2. Optimized Chat List Fetching

To keep the UI fast and reduce server load, use the `sinceTimestamp` parameter for incremental updates.

### API: `GET /getChatList`
**Parameters:**
- `userId`: Your User ID.
- `start`, `limit`: Pagination parameters.
- `sinceTimestamp`: (Optional) The `lastMessageTime` of the most recent chat in your local list.

**Behavior:**
- If `sinceTimestamp` is provided, the API only returns chats that have activity newer than that time.
- Use this to "top up" your list when receiving a `refreshChatList` event.

## 3. Chat Search Logic

The search API now prioritizes active conversations and sorts them by recency.

### API: `GET /chatWithUserSearch`
**Parameters:**
- `userId`: Your User ID.
- `searchString`: The name or username to search for.

**Features:**
- Returns only users you have an active (or resumed) chat with.
- Results are sorted by `lastMessageTime` (most recent first).
- Use this for searching within the Inbox.

## 4. Automatic Chat Acceptance

The backend now implements "Auto-accept on reply". 

- If a user receives a message request and **replies** to it (sends a message), the chat is automatically marked as `isAccepted: true`.
- It will immediately move from the "Requests" tab to the "Main Inbox" for both users.
- A `chatAccepted` and `refreshChatList` event will be emitted to ensure both UIs stay in sync.

## 5. Resuming Deleted Chats

When a user resumes a chat they previously deleted:
1. The backend resets the `isDeleted` flags.
2. If the chat was already accepted before, it stays accepted.
3. Both users receive a `refreshChatList` event.
4. The chat reappears at the top of the inbox because its `lastMessageTime` is updated.

## 6. Best Practices

- **Optimistic UI**: When a user sends a message, immediately add it to the chat screen and move the chat to the top of the inbox list locally while waiting for the server response.
- **Badge Counts**: Use the `getBadgeCounts` API or listen to `badgeCount` socket events to update the notification dots on the inbox icon.
- **Timestamp Comparison**: Always compare the `lastMessageTime` from the server with your local cache to avoid overwriting newer local state with older server data during slow network conditions.

---
*Documentation Version: 1.1.0*
