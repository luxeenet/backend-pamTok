# Socket Stability & Real-time Integration Guide

To ensure a stable and reliable real-time experience (messaging, notifications, and badges), the frontend must follow these connection and registration patterns.

## 1. Connection with User ID
Always attempt to connect to the socket with the `userId` in the handshake query. This ensures immediate room joining and state synchronization.

**Query Parameter**: `userId` or `globalRoom`
**Format**: `1234567890abcdef` or `globalRoom:1234567890abcdef`

```javascript
const socket = io(SERVER_URL, {
  query: {
    userId: "CURRENT_USER_ID"
  }
});
```

## 2. Post-Connection Registration (`join` event)
In cases where the `userId` is not available at the moment of connection (e.g., app update, cache clear, or guest-to-login transition), the frontend **MUST** call the `join` event as soon as the `userId` becomes available.

**Event**: `join`
**Payload**: `{ "userId": "CURRENT_USER_ID" }`

```javascript
// Call this after successful login or when app state is restored
socket.emit("join", { userId: "CURRENT_USER_ID" });
```

## 3. Reconnection Handling
When the socket reconnects after a disconnect, it may lose its room membership if the server has restarted or the session has timed out.

**Best Practice**: Always re-emit the `join` event on every successful connection if you are not passing the `userId` in the handshake query.

```javascript
socket.on("connect", () => {
  console.log("Socket connected!");
  if (currentUserId) {
    socket.emit("join", { userId: currentUserId });
  }
});
```

## 4. Standardized Real-time Events
The following events are now emitted to the user's private room (`globalRoom:userId`):

| Event Name | Description | Payload Data |
| :--- | :--- | :--- |
| `badgeCount` | Unread counts for messages and requests | `{ totalUnreadMessages, totalPendingRequests }` |
| `message` | New incoming message | `{ data: { _id, message, messageType, ... } }` |
| `messageRequest` | New incoming message request | `{ data: { _id, message, ... } }` |
| `typing` | Other user started typing | `{ chatTopicId, senderId }` |
| `stopTyping` | Other user stopped typing | `{ chatTopicId, senderId }` |
| `messageStatusUpdate` | Delivery/Read status update | `{ messageId, status, chatTopicId, isBulk }` |
| `refreshChatList` | Trigger to refresh the chat list UI | `{}` |

## 5. Notification Format
Push notifications for messages are now standardized to:
- **Title**: `New Message`
- **Body**: `[Actual Message Content]`

This simplifies the notification and ensures consistency across different message types.
