# Live Streaming Frontend Integration v2

This document provides updated instructions for integrating the live streaming features, reflecting recent backend changes for message persistence and sharing.

## 1. Pinned Messages (Persistence Support)

Pinned messages are now stored in the database. This means late-joining viewers will automatically see the pinned message upon connecting.

### Receiving Pinned Messages
You should listen for the `pinnedMessage` event in your live session component. This event is emitted by the server:
1. When the host pins a message.
2. Automatically when a user calls `addView` or `join-live`, if a pinned message already exists.

```javascript
socket.on("pinnedMessage", (data) => {
  const msg = JSON.parse(data);
  // msg: { messageId, text, userName, userImage, liveHistoryId }
  displayPinnedHeader(msg.text, msg.userName, msg.userImage);
});
```

### Unpinning
When the host unpins, all viewers receive:
```javascript
socket.on("unpinMessage", () => {
  hidePinnedHeader();
});
```

---

## 2. Live Share (In-App Invites)

The `shareLive` functionality allows users to send direct invites to their friends.

### Sending an Invite
Use the `shareLive` event when a user selects a friend to invite.
```javascript
socket.emit("shareLive", JSON.stringify({ 
  liveHistoryId: "current_live_id",
  senderId: "your_user_id",
  receiverUserId: "friend_user_id",
  senderName: "your_name"
}));
```

### Receiving an Invite (Global)
Listen for `liveInvite` in your main app component (where the socket connection is global).
```javascript
socket.on("liveInvite", (data) => {
  // data: { liveHistoryId, senderName, message }
  showGlobalNotification(data.message, () => {
    navigateToLiveRoom(data.liveHistoryId);
  });
});
```
*Note: A push notification is also automatically sent if the receiver is offline.*

---

## 3. Analytics Integration

After the live session ends, the host's profile analytics (`totalLiveViews`, `totalLiveHearts`, `totalLiveComments`) are updated. Refresh the user profile data from the REST API after the `endLive` event to show these updates.

```javascript
socket.on("endLive", () => {
  // 1. Show summary screen
  // 2. Refresh profile data via API
  refreshUserProfile();
});
```
