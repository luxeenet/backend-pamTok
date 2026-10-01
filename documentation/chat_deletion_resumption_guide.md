# Chat Deletion and Resumption - Frontend Guide

To improve user experience, the backend now handles chat deletion and resumption with a "soft-delete" approach per user. This ensures that when a user deletes a chat, it disappears from their view, but can be "resumed" later with a fresh message history for that specific user.

## 1. Deleting a Chat

When a user deletes an entire chat conversation, use the following endpoint:

**Endpoint:** `DELETE /client/chat/deleteChatTopic?chatTopicId=...&userId=...`

### Backend Behavior:
- Sets `isDeletedBySender` or `isDeletedByReceiver` to `true` on the `ChatTopic`.
- Sets `isDeletedBySender` or `isDeletedByReceiver` to `true` for **all existing messages** in that topic.
- The chat will no longer appear in the user's `getChatList`.
- The chat will no longer appear in `chatWithUserSearch` results for that user.

---

## 2. Resuming a Deleted Chat

When a user starts a "new" chat with someone they previously deleted a conversation with, the system **resumes** the old topic but treats it as a fresh start.

### Frontend Workflow:
1.  User searches for a contact (who they previously deleted a chat with).
2.  `chatWithUserSearch` will NOT return a `chatTopicId` if it was deleted.
3.  The frontend should allow the user to "Start Chat" (as if it's the first time).
4.  When the user sends the **first new message**:
    *   Backend automatically finds the old `ChatTopic`.
    *   Backend resets `isDeletedBySender: false` and `isDeletedByReceiver: false`.
    *   The chat topic immediately reappears in the `getChatList` for both users.
    *   **Crucially**: Old messages remain hidden (`isDeletedBySender: true` in the `Chat` model), so the user sees a "clean slate" starting from their newest message.

### Handling Message History:
When calling `getOldChat`, the backend automatically filters out messages marked as deleted for the requesting user.
- **If the chat was just resumed**: `getOldChat` will return only the newly sent message(s).
- **If the chat was NOT deleted**: `getOldChat` returns the full history as usual.

---

## 3. UI/UX Recommendations

- **Clean Slate**: Since old messages stay hidden, the frontend doesn't need to do anything special to "clear" the UI. Just call `getOldChat` and display what the server returns.
- **Search**: Always use `chatWithUserSearch` to check if a conversation "exists" for the user. If it returns `null` or no `chatTopicId`, treat it as a new conversation UI-wise.
- **Real-time**: If a user is on the chat list and receives a message for a previously deleted chat, the `ChatTopic` flags are reset by the backend, and the socket event will carry the `chatTopicId`. The frontend should simply insert/move the chat to the top of the list as normal.
