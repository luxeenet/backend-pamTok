# Chat Feature Integration Guide (Frontend)

This guide documents the changes made to the chat system and how to implement the new stability and deletion features on the frontend.

## 1. Read Receipts (Blue Ticks)

### The Change
The `GET /getOldChat` API no longer marks messages as read automatically. This prevents messages from showing as "Seen" to the sender just because the receiver opened the chat screen or loaded history.

### Frontend Implementation
To show correct blue ticks, the frontend must explicitly mark messages as read when they are actually viewed by the user.

#### Option A: Socket.io (Recommended for Real-time)
When the user views a specific message or enters a chat room:
- **Event**: `readAll`
- **Data**: `{ "chatTopicId": "TOPIC_ID", "userId": "MY_USER_ID" }`
- **Effect**: Marks all unread messages from the other user in that topic as read.

#### Option B: REST API
Call this endpoint when a specific message is seen:
- **Endpoint**: `PUT /updateStatus`
- **Body**: `{ "chatId": "MESSAGE_ID", "status": 3, "userId": "MY_USER_ID" }`
- **Status Codes**: 1 (Sent), 2 (Delivered), 3 (Read).

## 2. Deleting Chats

### Delete Specific Chat (Topic)
To delete a single conversation from the inbox:
- **Endpoint**: `DELETE /deleteChatTopic`
- **Query**: `?chatTopicId=TOPIC_ID&userId=MY_USER_ID`
- **Socket Event (Receiver)**: The user's other devices will receive `chatDeleted` event.

### Delete All Chats
To clear the entire inbox at once:
- **Endpoint**: `DELETE /deleteAllChatTopics`
- **Query**: `?userId=MY_USER_ID`
- **Socket Event (Receiver)**: The user's other devices will receive `allChatsDeleted` event.

## 3. Socket Events Summary

| Event Name | Description | Payload |
| :--- | :--- | :--- |
| `message` | Received a new message | `{ data: { ...messageObj } }` |
| `messageStatusUpdate` | A message you sent was delivered/read | `{ chatId, chatTopicId, status }` |
| `typing` | Other user is typing | `{ chatTopicId, senderId }` |
| `chatDeleted` | A specific chat was deleted | `{ chatTopicId }` |
| `allChatsDeleted` | Entire inbox was cleared | `{}` |

## 4. Best Practices
- **Stability**: Always join the chat room using `socket.emit("joinChat", { chatTopicId })` when entering a chat screen to receive real-time updates for that specific conversation.
- **Optimistic UI**: When deleting a chat, remove it from the local list immediately and handle the API/Socket response in the background.
