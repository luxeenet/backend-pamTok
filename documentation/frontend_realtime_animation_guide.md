# Frontend Guide: Real-time Video Counts & Reel Animations

This guide explains how to integrate real-time count updates (`views`, `likes`, `comments`, `shares`) and implement the requested reel animations.

## 1. Real-time Count Updates (Socket.io)

We have implemented video-specific rooms to sync engagement metrics in real-time.

### Step 1: Subscribe to Video Updates
When a user navigates to the main reel screen or opens a specific video, the frontend should join the corresponding `videoRoom`.

**Socket Events:**
- **Join Room:** `socket.emit("joinVideo", { videoId: "VIDEO_ID" });`
- **Leave Room:** `socket.emit("leaveVideo", { videoId: "VIDEO_ID" });` (Call this when navigating away).

### Step 2: Listen for Updates
Listen for the `video:updateCount` event to receive real-time updates.

```javascript
socket.on("video:updateCount", (data) => {
  // data = { 
  //   videoId: "...", 
  //   viewCount: 123, 
  //   formattedViewCount: "123",
  //   likeCount: 45, 
  //   formattedLikeCount: "45",
  //   commentCount: 10,
  //   formattedCommentCount: "10",
  //   shareCount: 5,
  //   formattedShareCount: "5"
  // }
  
  // Update your UI state for the specific videoId
  updateVideoCounters(data.videoId, data);
});
```

---

## 2. Like Icon Animation

To "WOW" users when they like a reel, implement a heart pop-up animation similar to Instagram/TikTok.

### CSS (Premium Micro-animation)
```css
@keyframes heartPop {
  0% { transform: scale(0); opacity: 0; }
  50% { transform: scale(1.5); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.animate-like {
  animation: heartPop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}
```

### JS Implementation
Trigger the animation class on the heart icon whenever `isLike` becomes `true`.

---

## 3. Gift Icon Animation ("Support Creator")

The gift icon should grab attention after the user has engaged with the content for a while.

### Logic:
1. Start a timer when a reel begins playing.
2. After **15-20 seconds** (or when the user has watched the reel 1.5 times), trigger the gift animation.

### Animation & Call-to-Action
- **Animation:** Use a subtle "shake" or "pulse" animation.
- **Label:** Display a floating badge or tooltip above/next to the icon saying **"support creator"**.

### Sample Trigger Logic:
```javascript
let engagementTimer = setTimeout(() => {
  if (isPlaying) {
    showGiftSupportBadge(true); // Show "support creator" text
    triggerGiftPulseIcon(true);  // Play shake animation
  }
}, 15000); // 15 seconds
```

---

## 4. Verification
You can verify the socket connection by checking your logs for:
`[Socket] Client ID joined videoRoom:VIDEO_ID`
And when an action happens (like/view/comment):
`[Socket] Video update emitted for VIDEO_ID: { ... }`
