# Chat Monetization Frontend Integration Guide

This guide explains how to integrate the new chat monetization features, including message limits, chat unlocking, and real-time locking notifications.

## 1. Chat List & Search Metadata

The `getChatList`, `chatWithUserSearch`, `recentChatWithUsers`, and `getOldChat` endpoints now include additional metadata for each chat topic. Use this data to determine if a chat is "Locked" and display appropriate UI (e.g., a lock icon or a blurred preview).

### New Fields in `data` array (Chat List/Search):
- `isUnlockedBySender` (Boolean)
- `isUnlockedByReceiver` (Boolean)
- `senderMessageCount` (Number)
- `receiverMessageCount` (Number)
- `otherUserChatUnlockPrice` (Number)
- `otherUserChatMessageLimit` (Number)

### New Fields in `getOldChat` response:
The `getOldChat` API now returns a `monetization` object:
```json
"monetization": {
  "isUnlocked": true/false,
  "ownMessageCount": 0,
  "otherUserChatUnlockPrice": 50,
  "otherUserChatMessageLimit": 2
}
```

### Determining Lock Status:
A chat is considered **LOCKED** for the current user if:
1. The other user has a `chatMessageLimit > 0`.
2. The current user has NOT unlocked it (`isUnlockedBySender/Receiver` is false).
3. The current user's message count (`sender/receiverMessageCount`) is greater than or equal to the other user's `chatMessageLimit`.

## 2. Real-time Blocking (Socket.io)

When a user tries to send a message via Socket.io and the limit has been reached, the server will NOT save the message. Instead, it will emit a `chatLocked` event to the sender.

### Listener: `chatLocked`
Listen for this event to show a "Chat Locked" dialog or snackbar to the user.

```javascript
socket.on("chatLocked", (data) => {
  const { chatTopicId, unlockPrice, message } = data;
  // TODO: Show a popup asking the user to unlock the chat for 'unlockPrice' coins.
});
```

## 3. Unlocking Chat

To unlock a chat, use the following API:

**Endpoint:** `POST /chat/unlock`
**Body:**
```json
{
  "userId": "YOUR_USER_ID",
  "chatTopicId": "THE_CHAT_TOPIC_ID"
}
```

## 4. UI Requirements

- **Chat List:** Show a small lock badge on the user's avatar if the chat is locked.
- **Chat Box Header:** Always display the `otherUserChatUnlockPrice` in the header of the chat screen (e.g., "Unlock for 50 coins") if the chat is currently locked.
- **Message Send Attempt:** When the user clicks "Send", if the chat is locked based on the `monetization` metadata, intercept the action and show the "Unlock Chat" dialog.
- **Socket Feedback:** If for any reason the frontend fails to block the message and it's sent to the socket, the `chatLocked` event will be emitted as a fallback. Handle this by showing the same unlock dialog.
- **Real-time Update:** After calling `unlockChat` and receiving success, update the header to remove the price and enable the message input area immediately.
- **Animations:** Use a smooth "Unlock" animation (e.g., a lock opening or a shimmer effect) when the `unlock` API returns success.
