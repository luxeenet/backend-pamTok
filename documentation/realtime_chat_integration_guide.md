# Real-time Chat Frontend Integration Guide

To achieve "Higher Real-time" in the chat box, the frontend must listen for socket events while the user is inside a chat conversation and append new messages immediately.

## 1. Socket Connection & Room Participation

The frontend must connect to the socket and join a "Global Room" unique to the user.

- **URL**: `YOUR_BACKEND_URL`
- **Query Params**: `{ globalRoom: "globalRoom:USER_ID" }`

```javascript
const socket = io(BASE_URL, {
  query: { globalRoom: `globalRoom:${myUserId}` }
});
```

## 2. Listening for Real-time Messages

Listen for the `message` and `messageRequest` events. These are emitted for **ALL** message types (Text, Image, Audio, Gift, Coin Request).

### Handling `message` Event

```javascript
socket.on("message", (data) => {
  console.log("New Real-time Message:", data);

  // 1. If user is in the Chat List:
  // Update the badge count and move the chat to top.

  // 2. If user is INSIDE the Chat Box:
  if (currentOpenChatTopicId === data.chatTopicId) {
    // Append the message to your local list immediately
    appendToMessageList(data);

    // Send a 'messageRead' event to the server
    socket.emit("messageRead", JSON.stringify({ messageId: data._id }));
  }
});
```

### Handling `messageRequest` Event

Used for users who don't follow each other yet.

```javascript
socket.on("messageRequest", (data) => {
  // Similar logic to 'message'
  if (currentOpenChatTopicId === data.chatTopicId) {
    appendToMessageList(data);
  }
});
```

### Handling `badgeCount` Event

The server emits this event whenever the unread count changes (new message, message read, request accepted).

```javascript
socket.on("badgeCount", (data) => {
  console.log("Unread counts updated:", data);
  // data: { unreadChatCount, unreadMessageRequestCount, totalBadgeCount }
  updateHomeBadgeIcon(data.totalBadgeCount);
  updateChatTabBadge(data.unreadChatCount);
  updateRequestTabBadge(data.unreadMessageRequestCount);
});
```

### Manual Badge Refresh

If you need to force a refresh of the counts (e.g., on app resume):

```javascript
socket.emit("getBadgeCount", JSON.stringify({ userId: myUserId }));
```

## 3. Real-time Monetization Updates

The backend now emits specific events to handle locking/unlocking without page refreshes.

### Handling `chatUnlocked`

When the other user pays to unlock the chat, your UI should update instantly to show the message input field.

```javascript
socket.on("chatUnlocked", (data) => {
  if (currentOpenChatTopicId === data.chatTopicId) {
    setIsLocked(false);
    // Optionally show a "Chat Unlocked" toast
  }
});
```

### Handling `chatLocked`

Emitted if the user exceeds the free message limit.

```javascript
socket.on("chatLocked", (data) => {
  if (currentOpenChatTopicId === data.chatTopicId) {
    setIsLocked(true);
    setUnlockPrice(data.unlockPrice);
  }
});
```

## 4. Typing Status

To show "User is typing...", use these events.

### Sending Typing Status

```javascript
// Start typing
socket.emit("typing", JSON.stringify({ 
  chatTopicId: chatTopicId, 
  senderId: myUserId, 
  receiverId: otherUserId 
}));

// Stop typing
socket.emit("stopTyping", JSON.stringify({ 
  chatTopicId: chatTopicId, 
  senderId: myUserId, 
  receiverId: otherUserId 
}));
```

### Listening for Typing Status

```javascript
socket.on("typing", (data) => {
  if (currentOpenChatTopicId === data.chatTopicId) {
    showTypingIndicator(true);
  }
});

socket.on("stopTyping", (data) => {
  if (currentOpenChatTopicId === data.chatTopicId) {
    showTypingIndicator(false);
  }
});
```

## 4. Stickers, GIFs and Advanced Media

The backend now supports Stickers and GIFs via specific `messageType` values. These usually involve sending a URL from a library (like Giphy or a custom sticker set).

### Sending a Sticker (MessageType: 6)

```javascript
socket.emit("message", JSON.stringify({
  senderUserId: myUserId,
  receiverUserId: otherUserId,
  chatTopicId: chatTopicId,
  messageType: 6,
  image: "https://...sticker_url.webp",
  message: "Sticker"
}));
```

### Sending a GIF (MessageType: 7)

```javascript
socket.emit("message", JSON.stringify({
  senderUserId: myUserId,
  receiverUserId: otherUserId,
  chatTopicId: chatTopicId,
  messageType: 7,
  image: "https://...gif_url.gif",
  message: "GIF"
}));
```

## 5. Message Status (WhatsApp-style Ticks)

The system uses the `status` field in the message object to track delivery and read states.

### Status Values:
- `1`: **Sent** (Single gray tick) - Default when message is created.
- `2`: **Delivered** (Double gray tick) - When the receiver's app receives the socket event.
- `3`: **Read** (Double blue tick) - When the receiver views the message.

### Triggering 'Delivered'
When your app receives a `message` event via socket, you should immediately notify the sender that it was delivered.

```javascript
socket.on("message", (data) => {
  // ... check if message is from others ...
  socket.emit("messageDelivered", JSON.stringify({ messageId: data._id }));
});
```

### Triggering 'Read'
When the user opens a chat or is already inside it when a message arrives:

```javascript
// For a single message
socket.emit("messageRead", JSON.stringify({ messageId: data._id }));

// For all messages in a topic (Bulk Read)
socket.emit("readAll", JSON.stringify({ 
  chatTopicId: currentChatTopicId,
  userId: myUserId 
}));
```

## 6. Chat Request Events

When a message request is handled by the receiver, the backend notifies both parties.

### Handling `chatRequestAccepted`

```javascript
socket.on("chatRequestAccepted", (data) => {
  console.log("Request Accepted:", data);
  // 1. Move chat from 'Requests' tab to 'Chats' tab
  // 2. If you are the sender, you can now enter the chat box
});
```

### Handling `chatRequestDeclined`

```javascript
socket.on("chatRequestDeclined", (data) => {
  console.log("Request Declined:", data);
  // Remove from requests list
});
```
```

### Listening for Status Updates
Both parties should listen for `messageStatusUpdate` to update the UI ticks.

```javascript
socket.on("messageStatusUpdate", (data) => {
  if (data.isBulk) {
    // Mark all messages from the OTHER user in this topic as read (status 3)
    updateAllMessagesToRead(data.chatTopicId);
  } else {
    // Update a specific message status
    updateMessageStatus(data.messageId, data.status);
  }
});
```

## Data Object Example (Updated)

The `data` received in the `message` event looks like this:

```json
{
  "_id": "65f...",
  "senderUserId": "65e...",
  "receiverUserId": "65d...",
  "chatTopicId": "65c...",
  "messageType": 1, // 1: Text, 2: Image, 3: Audio, 4: Gift, 5: Coin Request, 6: Sticker, 7: GIF
  "message": "Hello!",
  "image": "https://...", // Present for type 2, 4, 6, 7
  "audio": "https://...", // Present for type 3
  "status": 1, // 1: Sent, 2: Delivered, 3: Read
  "date": "4/2/2026, 12:00:00 AM",
  "createdAt": "2026-04-02T00:00:00.000Z",
  "isRead": false
}
```
