# Reel Battles: Frontend Architecture & UX Guide

This document outlines the professional user flow, UX/UI suggestions, performance optimization strategies, and the technical API integration for the Reel Battles feature in the Flutter/React Native app.

---

## 1. Professional User Flow (UX)

### Phase 1: Initiation (Creator A)
1. **Record/Select:** User A records a new video or selects one from the gallery.
2. **Configure Battle:** A "Reel Battle" toggle appears on the upload screen.
   - **Target:** "Open to Public" (anyone can challenge) or "Invite Friend" (search & select user).
   - **Stakes:** Input field to wager Creator Coins (e.g., 50 coins).
   - **Duration:** Dropdown for Battle Duration (e.g., 1 hour, 6 hours, 24 hours).
3. **Publish:** The video goes live in the feed. On the right side of the split-screen, a glowing "Pending Opponent" placeholder block is shown with an "Accept Challenge" CTA.

### Phase 2: Matchmaking (Creator B)
1. **Discovery:** Creator B sees the "Open Challenge" in their feed or receives a Push Notification if directly challenged.
2. **Acceptance:** Creator B taps "Accept Challenge". They are prompted to match the wager (e.g., 50 coins).
3. **Go Live:** Creator B uploads their response. The "Pending" placeholder is replaced by their video, and the Battle Timer begins.

### Phase 3: The Arena (Active Battle)
- **Split Screen:** The UI splits 50/50 vertically.
- **Hype Chat (Danmu):** Comments fly horizontally across the screen (Blue bubbles for Creator A, Red bubbles for Creator B).
- **Power-Ups:** Fans can tap a "Power-Up" floating action button (FAB) to spend coins on Shields or Multipliers.
- **Live Voting Bars:** An animated progress bar at the bottom pushes left or right depending on the vote ratio.

### Phase 4: Resolution & Spoils
- **Timer Zero:** The battle locks. A "WINNER" crown animation plays over the victor. The loser's video gets a grayscale filter overlay.
- **Spoils:** The system automatically credits the winner with the total wagered pool ($Wager \times 2$) and increments their "Battles Won" streak on their profile.

---

## 2. Performance & UI Optimization (Achieving 60 FPS)

To prevent lagging and keep the scroll feel light, follow these Flutter/React Native optimization strategies:

1. **Avoid Heavy Rebuilds:**
   - Use `ValueNotifier` or `Provider/Riverpod` selectively to update *only* the vote bar and power-up counters. Do not wrap the entire video player in an observer.
   - For Danmu (Hype Chat), use a lightweight custom painter or isolated AnimationControllers instead of heavy nested widgets.
2. **Video Player Optimization:**
   - **Pre-caching:** Use the `pagination.nextStart` metadata from the API to prefetch the next few videos in the background.
   - **Single Hardware Decoder:** *Never* play two videos at full hardware acceleration if the device can't handle it. In a battle, merge audio or mute the inactive one, and pause off-screen videos instantly using a visibility detector (`VisibilityDetector` package in Flutter).
3. **State Management:**
   - Keep the Socket connection totally separated from UI building. Listen to socket events in a global service layer, and only push state changes to the specific Active Battle widget.

---

## 3. Comprehensive API Integration Guide

Reel Battles are built directly on top of the existing infrastructure. Below are the precise API usages to implement the flows correctly on the frontend.

### A. Creating a Battle (Upload API)
To initiate a Reel Battle, you upload a video using the standard endpoint but pass the new battle-specific flags.

**Endpoint:** `POST /video/uploadvideo?userId={userId}`
**Content-Type:** `multipart/form-data`

**Request Body (form-data):**
- `videoUrl`: (File) The video file itself. *Required.*
- `videoImage`: (File) The thumbnail image. *(Optional - server auto-generates if missing)*.
- `videoTime`: (String/Integer) Duration of the video in seconds. *Required.*
- `songId`: (String) ID of the song used. *(Optional)*
- `caption`: (String) Text caption. *(Optional)*
- `hashTagId`: (String) Comma-separated list of hashtag IDs. *(Optional)*
- `mentions`: (String) Comma-separated list of User IDs. *(Optional)*
- `isReelBattle`: `true` *(Required to trigger a battle)*
- `battleType`: `"open"` or `"1v1"` *(Required)*
- `wagerCoins`: (Integer) E.g., `50`. Will be immediately deducted from the Creator's wallet. *(Optional, defaults to 0)*
- `battleDurationHours`: (Number/Decimal) Length of the battle in hours. E.g., `0.5` (30 mins), `1`, `6`, `24`. *(Optional, defaults to 24)*
- `challengerId`: (String) Target User ID. *(Required ONLY if battleType is "1v1")*

**Error Response (Insufficient Balance):**
```json
{
  "status": false,
  "message": "Insufficient coins to start this battle. Please recharge your wallet.",
  "rechargeRequired": true
}
```
*Note: If `rechargeRequired` is true, show the wallet/recharge dialog immediately.*

**Response:**
Returns `status: true` and the video data. The video will have `battleStatus: "waiting"`.

---

### B. Accepting a Challenge
When Creator B wants to accept Creator A's pending 1v1 challenge or open challenge.

**Endpoint:** `POST /battle/accept?userId={currentUserId}&videoId={videoId}`
**Content-Type:** `multipart/form-data`

**Request Body (form-data):**
- `videoUrl`: (File) Creator B's response video. *Required.*
- `videoImage`: (File) Creator B's thumbnail. *(Optional)*
- `caption`: (String) Creator B's caption. *(Optional)*

*Note:* The backend automatically deducts the matching `wagerCoins` from Creator B's wallet upon acceptance.

**Error Response (Insufficient Balance):**
```json
{
  "status": false,
  "message": "Insufficient coins to match this challenge. Please recharge your wallet.",
  "rechargeRequired": true
}
```

---

### C. Ignoring/Declining a Challenge
If Creator B does not want to accept a 1v1 challenge.

**Endpoint:** `POST /battle/ignore?userId={currentUserId}&videoId={videoId}`
**Method:** POST

Marks the `battleStatus` as `"ignored"` and notifies the original creator.

---

### D. Fetching Pending Challenges (1v1)
To show a list of challenges waiting for the logged-in user.

**Endpoint:** `GET /battle/pending-challenges?userId={userId}`
**Method:** GET

Returns an array of videos where the current user is the `challengerId` and `battleStatus` is `"waiting"`.

---

### E. User Profile: The Reel Battle Tab
To show only reel battles for a specific user (for their "Reel Battle" profile tab).

**Endpoint:** `GET /video/videosOfUser?toUserId={userId}&type=reelBattle&userId={currentUserId}`
**Method:** GET

**Response:**
Returns only videos with `isReelBattle: true`. All response objects include full battle metadata (`creatorVotes`, `challengerVotes`, `remainingSeconds`, etc.).

*Note: The standard `GET /video/videosOfUser?toUserId={userId}` now filters out all Reel Battles by default to prevent them from appearing in the main grid.*

---

### F. Watch Later (Bookmarks) for Battles
When a user fetches their "Watch Later" list, if an item is a Reel Battle, it now contains all live metadata.

**Endpoint:** `GET /video/getSavedVideos?userId={userId}`
**Method:** GET

**Response Item Extensions:**
If `isReelBattle: true`, the following fields are populated:
- `battleStatus`, `remainingSeconds`, `creatorVotes`, `challengerVotes`, `isVoted`, `votedFor`, `challengerUserName`, etc.

**UI Recommendation:** Use the `isReelBattle` flag in the saved list to decide whether to open the standard Reel Player or the `reelbattle` (Split Screen) Player.

---

### G. The Feed & Global Clock (Latency Handling)
**Endpoint:** `GET /video/getAllVideos?userId={userId}&type=reelBattle` (or normal feed types)
**Method:** GET

The feed now includes vital pieces of metadata at the root response for professional UI handling:
- `data[].remainingSeconds`: Exact seconds left in the battle.
- `data[].caption`: (String) Video description for the Creator (Upper side).
- `data[].challengerCaption`: (String) Video description for the Accepter (Lower side).
- `data[].isVoted`: (Boolean) True if the current user has already voted on this battle.
- `data[].votedFor`: (String) "creator" or "challenger" (empty if not voted).
- `data[].challengerName`: (String) Populated name of the accepter.
- `data[].challengerUserName`: (String) Populated username of the accepter.
- `data[].challengerUserImage`: (String) Populated profile image of the accepter.
- `data[].challengerIsVerified`: (Boolean) Verification status of the accepter.

**Implementation:** Do *not* use the user's phone clock for timers. Start a local `Timer.periodic` counting down from `remainingSeconds`.

---

### F. Voting & Gamification
**Vote Endpoint:** `POST /battle/vote?userId={currentUserId}`
**Content-Type:** `application/json`
**Payload:** 
```json
{
  "videoId": "64bcde...",
  "votedFor": "creator" // or "challenger"
}
```

**Response Extension:**
```json
{
  "status": true,
  "message": "Vote cast successfully!",
  "data": {
    "creatorVotes": 105,
    "challengerVotes": 98,
    "isVoted": true,
    "votedFor": "creator",
    "animationTrigger": "amazing"
  }
}
```

---

## 4. Socket.io Real-Time Events (Gamification)

To make the battle feel alive, listen to these global socket events:

### Event: `battle:update`
Emitted when a vote is cast.
**Payload:** `{ videoId, creatorVotes, challengerVotes, votedFor, userId, animationTrigger }`
**Action:** 
1. Animate the VS progress bar smoothly to the new ratio.
2. If `animationTrigger === "amazing"`, trigger the "Amazing" full-screen light-weight animation.

---

## 5. Professional UX Requirements

To achieve a "WOW" effect and professional feel, follow these UI rules:

### A. Professional Layout
- **Vertical Split:** Challenger (Initiator/Creator) must be in the **Upper** video block. Accepter (ChallengerId) must be in the **Lower** video block.
- **Username & Description Overlays:**
    - Top video shows `@creatorUserName` and its `caption`.
    - Bottom video shows `@challengerUserName` and its `challengerCaption`.
    - **Click Action:** Tapping either username OR the video itself must open the **Profile Dialog** for that specific user.

### B. The "Amazing" Voting Button
- **Placement:** Floating "Amazing" button (Heart or Star icon) on the right side of each video half.
- **State Management:**
    - If `isVoted` is true, the button for the side the user voted for should be **Glowing** or marked with a **"Voted" checkmark**.
    - If `isVoted` is true, clicking any vote button should show a Toast: "You have already cast your vote!" (Avoid redundant server calls).
- **Animations:** 
    - When clicked, trigger a **Burst Animation** (e.g., Lottie particles) that spreads across the screen.
    - **Performance:** Keep animations light-weight (SVG/Lottie) to avoid UI lagging. Avoid heavy GIF/Video overlays.

### C. Real-time Progress Bar
- **Central VS Line:** A thin, glowing line at the split boundary.
- **Percentage Logic:** Pushes up/down (or left/right in horizontal split) based on `(creatorVotes / (creatorVotes + challengerVotes)) * 100`.
- **Interpolation:** Use `Tween` animations or `AnimatedContainer` in Flutter to make the movement feel silk-smooth (0.5s duration).

---
