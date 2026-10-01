# 📋 Shortie: Messaging Stability Checklist

Use this checklist to verify that the messaging system is robust against network failures and provide a premium user experience.

## 🚀 1. Individual Conversation Stability
- [ ] **Optimistic UI**: Messages appear instantly in the chat bubble with a "Sending..." indicator.
- [ ] **Outbox Pattern**: If the socket emit or API call fails, the message is saved to a local SQLite/Hive `Outbox` table.
- [ ] **Sequential Delivery**: Outbox messages are sent in the exact order they were created.
- [ ] **Duplicate Prevention**: If an API call retries, ensure the same message isn't shown twice (use local unique IDs until backend ID is received).
- [ ] **Media Handling**: Image/Audio uploads are queued and resumed individually if the connection drops.

## 📥 2. Chat List (Inbox) Stability
- [ ] **Optimistic Last Message**: When a message is sent, the Inbox list immediately reflects the new text and moves the topic to the top.
- [ ] **Pull-to-Refresh**: Explicitly triggers a `/getChatList` API call.
- [ ] **Badge Synchronization**: `totalUnreadMessages` matches the sum of unread counts in the list.
- [ ] **Real-time Reordering**: Socket event `refreshChatList` triggers a background fetch or local reorder.

## 🔄 3. Reconnection Protocol
- [ ] **Re-Join Rooms**: App calls socket `join` and `registerUser` immediately after `onConnect`.
- [ ] **Conversation Catch-up**: Active chat calls `/getOldChat?sinceId=[LAST_LOCAL_ID]` on resume/reconnect.
- [ ] **Inbox Catch-up**: App calls `/getChatList` to sync background changes.
- [ ] **Status Recovery**: Pending "Delivered" and "Read" statuses are emitted via socket once connectivity returns.

## 🛠️ 4. Edge Cases
- [ ] **App Background/foreground**: App refreshes data if it has been in the background for more than 5 minutes.
- [ ] **Multiple Devices**: Handle `refreshChatList` to update the UI if the user sends a message from another device.
- [ ] **Slow Network**: Show a non-intrusive "Connecting..." banner instead of blocking the UI.
