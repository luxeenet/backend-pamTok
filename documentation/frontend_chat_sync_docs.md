# Frontend Chat Synchronization Guide

This guide ensures that the frontend correctly handles the updated real-time messaging logic to prevent duplication and ensure instant message receipt.

## 1. Avoid Local Duplication

The backend now correctly avoids emitting messages back to the sender. However, to be 100% safe, the frontend should implement "De-duplication" based on message IDs.

### Best Practice:
When receiving a message via socket, check if the `_id` already exists in your local state before appending.

```javascript
socket.on("message", (data) => {
  // Check if message is already in the list (e.g., from a pending REST state)
  const exists = messageList.find(m => m._id === data._id || m.id === data.id);
  
  if (!exists) {
    appendMessage(data);
  } else {
    // If it exists, you might want to update its status (e.g., from 'sending' to 'sent')
    updateMessageStatus(data._id, data.status);
  }
});
```

## 2. Real-time Directional Sync

The backend now automatically targets the **other person's** global room. 

- **Initiator sends to Target**: Emitted to `globalRoom:TARGET_ID`.
- **Target sends back to Initiator**: Emitted to `globalRoom:INITIATOR_ID`.

### Frontend Requirement:
Ensure the user is **always** joined to their own global room:
`socket.emit("join", "globalRoom:" + myUserId);` (or via query params on connection).

## 3. Real-time Inbox Updates

When a message arrives, the backend also emits `refreshChatList`.

```javascript
socket.on("refreshChatList", () => {
   // Re-fetch the chat list API to show the latest snippet and unread counts
   fetchChatList();
});
```

## 4. Troubleshooting duplication

If you still see doubled messages:
1. **Check if you are appending locally on "Send Click"**: If you append before the API/Socket response, ensure you don't append again when the socket event arrives.
2. **Check Socket Rooms**: Ensure you are not joining the SAME room as the other user. You should only be in `globalRoom:YOUR_ID`. The backend handles the "targeting" to cross-emit.
