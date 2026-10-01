# Real-time Chat Deletion & Synchronization - Frontend Guide

To support a seamless and independent chat deletion experience, we have implemented per-user deletion flags and real-time socket notifications. This guide explains how to integrate these features.

## 1. Deletion Actions

### Entire Conversation (Topic)
When a user chooses to delete a whole chat conversation:
- **API**: `DELETE /client/chat/deleteChatTopic?chatTopicId=...&userId=...`
- **Result**: The chat disappears from the user's list and history. It remains visible for the other user.
- **Monetization**: Message counts and unlock status are **preserved** in the background.

### Specific Message
When a user deletes a single message:
- **API**: `DELETE /client/chat/deleteChat?chatId=...&userId=...`
- **Result**: The message is hidden for the user but remains visible for the other party.

---

## 2. Real-time Socket Events

The backend now emits specific events when a deletion occurs. The frontend **MUST** listen for these to update the UI instantly.

### `chatDeleted`
Emitted when a user deletes a whole topic.
- **Recipient**: Only the user who performed the deletion.
- **Payload**: `{ "chatTopicId": "..." }`
- **Frontend Action**: 
    - Remove the conversation from the Chat List.
    - If the user is currently inside that chat screen, navigate back and clear the message cache.

### `messageDeleted`
Emitted when a user deletes a specific message.
- **Recipient**: Only the user who performed the deletion.
- **Payload**: `{ "chatId": "..." }`
- **Frontend Action**: Remove that specific message bubble from the UI.

---

## 3. Resumption Flow & Monetization

A deleted chat is never "gone" from the database; it is just hidden. It reappears when new activity occurs.

### How Resumption Works:
1.  **Incoming Message**: If User A previously deleted the chat with User B, and User B sends a message:
    - User A receives a `message` socket event.
    - User A's Chat List will now include the chat again (un-hidden).
    - **History**: Calling `getOldChat` will return **only** the new message(s). Old messages remain hidden.
2.  **Explicit Start**: If User A searches for User B and clicks "Message":
    - Call `getOldChat`. It will return an empty list if it was previously deleted.
    - When User A sends the first message, the chat becomes "active" again in their list.

### ⚠️ Monetization & "New Chat" Flow:
**Important**: Deleting a chat **DOES NOT** reset message limits or unlock status.
- If a user reached a limit and deletes the chat to try and "reset" it, the counter will STILL be at the limit when the chat is resumed.
- **"New Chat" Resumption**: If users do **not** follow each other, a deleted chat resumes as a **Message Request** (fresh start). If they follow each other, it resumes as a **Direct Message**.
- The frontend should always rely on the `monetization` metadata and `isAccepted` flag returned by `getChatList` and `getOldChat`.

---

## 4. Search Behavior

- Use `chatWithUserSearch` to find existing active conversations.
- If a user deleted a chat, they will **NOT** find it in "Chat Search". They should look in the "Global User Search" to resume a conversation.
- The `lastMessage` preview in the chat list is automatically filtered by the server to hide messages marked as deleted by the user.
