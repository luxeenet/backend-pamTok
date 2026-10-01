# Master Documentation: Professional Live Streaming Frontend Integration

This document is the **definitive guide** for implementing the complete live streaming system. It covers connection management, WebRTC signaling, interactive social features, in-app sharing, advanced moderation, and professional engagement tools (Goals & Rankings).

---

## 🚀 1. Session Connection & Initialization

Every user must first connect to the global socket room. When entering a live session, they must use the `join-live` event to synchronize with the room and initiate signaling.

### Joining the Live Session
**Important**: Call this as soon as the live view component mounts.
```javascript
// Data: { liveHistoryId: "string", role: "host" | "viewer" }
socket.emit("join-live", JSON.stringify({
  liveHistoryId: "live_session_789",
  role: isHost ? "host" : "viewer"
}));
```

---

## 🎥 2. WebRTC Signaling (The "No Black Screen" Logic)

To transmit video and audio, the Host and Viewer must exchange SDP (Session Description Protocol) and ICE Candidates.

### Step 1: Host Listens for New Viewers
When a viewer joins, the server tells the Host with an object `{ socketId, role }`:
```javascript
socket.on("user-connected", async (data) => {
  const viewerSocketId = data.socketId; // Extract string ID
  const role = data.role; // e.g. "viewer" or "speaker"
  
  const pc = new RTCPeerConnection(rtcConfig);
  
  // 1. Add local stream tracks to PC
  localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

  // 2. Create Offer
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  
  // 3. Send Offer to specific Viewer
  socket.emit("webrtc-offer", { sdp: offer, to: viewerSocketId });
});
```

### Step 2: Viewer Receives Offer
```javascript
socket.on("webrtc-offer", async (data) => {
  const pc = new RTCPeerConnection(rtcConfig);
  
  // 1. Handle incoming tracks
  pc.ontrack = (event) => {
    remoteVideoElement.srcObject = event.streams[0];
  };

  // 2. Set Remote Description
  await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
  
  // 3. Create Answer
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  
  // 4. Send Answer back to Host
  socket.emit("webrtc-answer", { sdp: answer, to: data.from });
});
```

### Step 3: ICE Candidate Exchange
Both sides must implement this:
```javascript
// A. Sending candidates
pc.onicecandidate = (event) => {
  if (event.candidate) {
    socket.emit("webrtc-ice-candidate", { candidate: event.candidate, to: targetSocketId });
  }
};

// B. Receiving candidates
socket.on("webrtc-ice-candidate", async (data) => {
  await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
});
```

---

## ❤️ 3. Interactive Social Features

### TikTok-Style Hearts (Likes)
```javascript
// Sending (Viewers tap)
socket.emit("liveHeart", JSON.stringify({ userId, liveHistoryId }));

// Receiving (All) - Use this to trigger your animation library
socket.on("liveHeart", (data) => {
  const { userId } = JSON.parse(data);
  triggerHeartAnimation(userId);
});
```

### Live Chat & Profile Navigation
When a user sends a comment, the payload includes profile info. Tapping a comment should navigate to the `userId` profile.
```javascript
// Sending (Any)
socket.emit("liveChat", JSON.stringify({ liveHistoryId, userId, name, image, message }));

// Receiving (All)
socket.on("liveChat", (data) => {
  const msg = JSON.parse(data);
  appendChatMessage(msg.name, msg.message, msg.userId);
});
```

### Gifts
```javascript
// Sending (Viewer sends gift)
socket.emit("gift", JSON.stringify({ 
  senderUserId, receiverUserId, liveHistoryId, giftId, coin, giftCount 
}));

// Receiving (All)
socket.on("gift", (data) => {
  const { giftData, senderUser, receiverUser } = data;
  showGiftAnimation(giftData.giftId, senderUser.name);
});
```

---

## 🛡️ 4. Advanced Moderation & UI Management

### Pinned Messages (Host Only)
```javascript
// Pinning (Host)
socket.emit("pinnedMessage", JSON.stringify({ messageId, text, userName, liveHistoryId }));

// Unpinning (Host)
socket.emit("unpinMessage", JSON.stringify({ liveHistoryId }));

// Receiving Pinned Update
socket.on("pinnedMessage", (data) => {
  const msg = JSON.parse(data);
  displayPinnedHeader(msg.text, msg.userName);
});

// Receiving Unpin Update
socket.on("unpinMessage", () => {
  hidePinnedHeader();
});
```

### Kick & Mute
| Action | Socket Event | Payload | target user receives |
| :--- | :--- | :--- | :--- |
| **Kick** | `kickUser` | `{ userIdToKick, liveHistoryId }` | `kickedFromLive` |
| **Mute** | `muteUser` | `{ userIdToMute, liveHistoryId }` | `userMuted` |

---

## 🔗 5. Sharing & In-App Invites

Users can invite friends within the app to join the live session.

### Sending Invite
```javascript
socket.emit("shareLive", JSON.stringify({ 
  liveHistoryId, senderId, receiverUserId, senderName 
}));
```

### Receiving Invite (Anywhere in App)
Listen for this in your global socket listener.
```javascript
socket.on("liveInvite", (data) => {
  showInvitePopup(`${data.senderName} invited you to join their live!`, data.liveHistoryId);
});
```

---

## 🚀 6. Professional Engagement Tools

### Live Stream Goals
Hosts can set "Goals" (e.g., Target Hearts) that update in real-time.
```javascript
// Update Goal (Host)
socket.emit("liveGoalUpdate", JSON.stringify({ liveHistoryId, goalType: 'hearts', goalTarget: 500 }));

// Listen for Progress (All)
socket.on("liveGoalProgress", (data) => {
  const { current, target } = data;
  updateGoalProgressBar(current, target);
});
```

### Top Gifters Ranking
Display the Top 3 supporters of the session.
```javascript
// Fetch Ranking (Any)
socket.emit("getTopGifters", JSON.stringify({ liveHistoryId, hostUserId }));

// Receiving Ranking
socket.on("topGifters", (data) => {
  const { topGifters } = data; // Array of top 3 users with [name, image, totalCoins]
  displayRankings(topGifters);
});
```

---

## 🏁 7. Ending & Analytics

The Host must emit `endLive` to finalize stats.
```javascript
socket.emit("endLive", JSON.stringify({ liveHistoryId }));
```

### Profile Analytics
The server automatically updates the Host's `User` profile with session stats:
- `totalLiveViews` (incremented by session total viewers)
- `totalLiveHearts` (incremented by session total hearts)
- `totalLiveComments` (incremented by session total chats)

Frontend should fetch the updated `User` document after the live session to show the refreshed analytics on the profile page.

---

> [!IMPORTANT]
> **RTC Configuration**: Ensure your `rtcConfig` (iceServers) includes at least one stable STUN server (e.g., `stun:stun.l.google.com:19302`). 
> 
> For reliable global connections across firewalls and symmetric NATs, setting up a **Dedicated TURN Server (Coturn)** is highly recommended.
>
> 📖 **[Setup Dedicated TURN Server Guide](./documentation/frontend_turn_server_setup.md)**
> 📖 **[Frontend Integration: Dynamic TURN Credentials](./documentation/frontend_webrtc_dynamic_credentials_guide.md)**


