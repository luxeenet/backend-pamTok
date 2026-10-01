# Frontend Integration Guide: Pro-Level Chat Socket Implementation

To prevent chat messages from "leaking" into unrelated inbox chats, the backend has transitioned to a **Topic-Specific Room Architecture**.

## 1. Entering a Chat (Join Room)
When a user opens a specific chat conversation, the frontend MUST emit the `joinChat` event. This ensures the user only receives real-time messages for the active conversation.

**Event:** `joinChat`
**Payload:**
```json
{
  "chatTopicId": "65f...123"
}
```

**Implementation Example (Javascript/Flutter):**
```javascript
socket.emit('joinChat', JSON.stringify({ chatTopicId: currentTopicId }));
```

---

## 2. Exiting a Chat (Leave Room)
When the user leaves the chat screen or navigates back to the inbox list, emit the `leaveChat` event to stop receiving topic-specific messages.

**Event:** `leaveChat`
**Payload:**
```json
{
  "chatTopicId": "65f...123"
}
```

---

## 3. Handling Incoming Messages
The `message` event is now exclusively emitted to users who have joined the specific `chatRoom:chatTopicId`.

**Event:** `message`
**Usage:** Use this event to append new messages to your active chat UI.

---

## 4. Handling Inbox List Updates
The backend still emits events to the user's `globalRoom` to allow the inbox list to update in the background.

| Event | Logic |
|---|---|
| `refreshChatList` | Triggered when any message is received. Frontend should reload the inbox list. |
| `badgeCount` | Provides updated unread counts for the whole app. |
| `messageRequest` | Emitted when a new message request arrives. |

---

## 6. Avoiding Duplicate Messages (Optimistic UI)
The backend now uses `socket.to(topicRoom).emit()` which broadcasts messages to all participants **except the sender**.

### Why this change?
To prevent the "Double Message" issue where the sender sees two identical messages (one they added locally and one they received back from the socket).

### How to handle on Frontend:
1.  **Optimistic UI**: When the user clicks "Send", immediately append the message to the local list with a temporary ID.
2.  **Confirmation**: Since the backend will **not** send the message back to you via socket, you should rely on the API response (if using REST) or simply assume delivery if no socket error occurs.
3.  **Real-Time for Others**: The other user(s) in the room will still receive the message via the `message` socket event as usual.

---

## Summary of Best Practices
1.  **Always Join on Open**: Emit `joinChat` immediately when the chat screen loads.
2.  **Clean up on Close**: Emit `leaveChat` on `dispose` or `unmount`.
3.  **Local ID Check**: Even with rooms, it's a best practice to verify `incomingMessage.chatTopicId == currentScreenTopicId` before updating the UI.
4.  **Handle Your Own Messages**: Don't wait for a socket event to show the message you just sent.
