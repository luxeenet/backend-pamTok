# Frontend Integration Guide: Chat Deletion & Synchronization

This guide explains how to properly implement chat deletion and handle real-time synchronization on the frontend.

## 1. API Endpoints

### Delete a Specific Chat Topic (Inbox Item)
**Endpoint**: `DELETE /deleteChatTopic`
**Query Parameters**:
- `chatTopicId`: The ID of the chat conversation.
- `userId`: The ID of the current user.

**Description**: Marks the chat as deleted for the current user. All associated messages will also be hidden for this user.

### Clear All Chats (Bulk Delete)
**Endpoint**: `DELETE /deleteAllChatTopics`
**Query Parameters**:
- `userId`: The ID of the current user.

**Description**: Marks all chat conversations as deleted for the current user.

---

## 2. Real-time Synchronization (Sockets)

The backend emits specific events when chats are deleted. Your frontend should listen for these events to update the UI instantly.

### Handling `chatDeleted`
Emitted when an individual chat is deleted.

```javascript
socket.on("chatDeleted", (data) => {
  const { chatTopicId } = data;
  // 1. Remove the chat from your local inbox list
  // 2. If the user is currently viewing this chat, navigate back to the inbox
});
```

### Handling `allChatsDeleted`
Emitted when the user clears their entire inbox.

```javascript
socket.on("allChatsDeleted", () => {
  // 1. Clear the entire local inbox list
  // 2. Navigate to a "No messages" state
});
```

### Handling `refreshChatList`
Emitted when:
1. A new message arrives for the receiver.
2. **NEW**: The **sender** resumes a chat they previously deleted.
3. An action (like unlocking a chat) requires the list to be updated.

```javascript
socket.on("refreshChatList", () => {
  // Call your getChatList API to fetch the latest data
  // This ensures the chat reappears immediately if it was hidden
  fetchChatList();
});
```

---

## 3. Best Practices for Resuming Chats

When a user sends a message to someone they previously deleted a chat with, the backend now **reuses** the existing `ChatTopic` record.

- **Inbox Display**: After sending a new message, the backend resets the deletion flags. The sender will receive a `refreshChatList` event immediately, allowing the inbox to update and show the chat without manual interaction.
- **Message History**: Old messages that were deleted will remain hidden for the user who deleted them. Only the new message (and any messages from the other user that weren't deleted) will be visible.
- **Optimistic UI**: When deleting a chat, remove it from the UI immediately without waiting for the API response. When sending a message that resumes a chat, the frontend can expect a `refreshChatList` event to populate the inbox entry.

---

## 4. Summary of Logic
| Action | Backend Status | Result for Sender | Result for Receiver |
| :--- | :--- | :--- | :--- |
| Delete Chat | `isDeletedBySender = true` | Disappears from list | Stays in list |
| New Message | `isDeletedBySender = false` | Reappears (via `refreshChatList`) | Updates (via `refreshChatList`/`message`) |
