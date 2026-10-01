# Chat Resumption & "New Chat" Logic - Backend & Frontend Guide

When a user deletes a chat conversation, the system is designed to provide a "Fresh Start" upon resumption. This guide covers the logic for both Backend and Frontend.

## 1. Core Logic Overview

- **Deletion**: Setting `isDeletedBySender/Receiver = true` on the `ChatTopic` and all associate `Chat` messages.
- **Resumption**: Occurs when a new message or gift is sent between the two users.
- **"New Chat" Experience**: 
    - The user who deleted starts with **0 history** (old messages remain hidden).
    - **Followers**: If users follow each other, the chat resumes as a **Direct Message**.
    - **Non-Followers**: If users do NOT follow each other, the chat REVERTS to a **Message Request**, even if it was previously accepted.

---

## 2. Transition Matrix

| Previous State | Action | User Relationship | Resumption Result |
| :--- | :--- | :--- | :--- |
| Accepted Chat | User A Deletes | Followers | **Direct Message** (Unhidden) |
| Accepted Chat | User A Deletes | **NOT** Followers | **Message Request** (New) |
| Request Sent | User A Deletes | N/A | **Message Request** (Stays) |

---

## 3. Frontend Implementation

### Listening for Resumption
The frontend should listen for the standard `message` or `messageRequest` socket events. If a chat was previously "deleted" (removed from local state), these events will bring it back.

### Handling "New Chat" State
When a chat is resumed as a "Message Request" (Non-Followers), the frontend **must** show the "Accept/Decline" UI again.

```javascript
// Example: Checking if a resumed chat is a request
socket.on("messageRequest", (data) => {
    // If this topic was previously in 'deleted' state locally,
    // re-initialize it as a Pending Request.
    if (isTopicDeletedLocally(data.chatTopicId)) {
        showNewRequestNotification(data);
    }
});
```

### History Synchronization
When entering a resumed chat, always call `GET /client/chat/getOldChat`. 
- The server will automatically return only the messages sent **after** the deletion.
- Verify the `isAccepted` flag in the `chatTopic` response to decide which UI to show.

---

## 4. Monetization Preservation
Deleting a chat **never** resets:
1. Message Counts
2. Unlock Status (if coins were already paid)

The `monetization` metadata returned by the API will always stay consistent across deletions and resumptions.
