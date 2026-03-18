# Reel Battle: Frontend Implementation Guide

This guide explains how to integrate the newly added Reel Battle features into the frontend (Flutter/React Native) application. 
Reel Battles are built directly on top of the existing Video infrastructure, meaning likes, comments, and views work exactly as they do for regular videos.

## 1. Creating a Reel Battle
When uploading a video, users can now specify if it's a Reel Battle. This uses the exact same `uploadvideo` API endpoint as regular videos.

**Endpoint**: `POST /video/uploadvideo?userId={userId}` (multipart/form-data)

**New Fields to Append**:
- `isReelBattle`: `"true"` (string or boolean)
- `battleType`: `"open"` or `"1v1"`
- `challengerId`: (Only required if `battleType` is `"1v1"`) The ID of the targeted user.

## 2. Handling 1v1 Challenges (Pop-up Flow)
For 1v1 battles, the targeted user will receive a push notification of type `"REEL_BATTLE"`. When they open the app, you should check for any pending challenges and show them a recurring pop-up.

**Endpoint to Check Pending Challenges**:
`GET /battle/pending-challenges?userId={currentUserId}`
*Returns an array of video objects where `battleStatus === "waiting"` and the user is the target `challengerId`.*

### Accepting a Challenge
If the target clicks "Accept", they need to upload their counter-video.

**Endpoint**: `POST /battle/accept?userId={currentUserId}&videoId={battleVideoId}` (multipart/form-data)
**Payload**:
- `videoUrl`: The video file
- `videoImage` (optional): The thumbnail image
- `caption` (optional): Text caption

*If successful, the battle status changes to `"active"` and the 24-hour voting period begins.*

### Ignoring a Challenge
If the target clicks "Ignore" or "Decline".

**Endpoint**: `POST /battle/ignore?userId={currentUserId}&videoId={battleVideoId}`
*Status changes to `"ignored"` and the original creator gets a notification.*

## 3. The Feed (getAllVideos)
The standard feed API (`GET /video/getAllVideos`) now automatically blends Reel Battles into the flow.
You will need to check the `isReelBattle` boolean. If it's `true`, the UI should switch to a Split Screen layout.

**New Video Object Fields for Reels**:
- `isReelBattle` (boolean): `true`
- `battleType` (string): `"open"` | `"1v1"`
- `battleStatus` (string): `"waiting"` | `"active"` | `"ended"`
- `battleEndTime` (ISO Date): When the voting closes.
- `creatorVotes` (number): Votes for the original video creator.
- `challengerVotes` (number): Votes for the challenger.
- `challengerId` (string)
- `challengerVideoUrl` / `challengerVideoUrlMedium` / `challengerVideoUrlLow`
- `challengerVideoImage`
- `challengerCaption`

*Note: For "Open" battles that are "waiting", the challenger fields will be empty. You should display an "Accept Challenge" / "Join Battle" button taking half the screen instead of a second video.*

## 4. Voting Mechanism
When the battle is `"active"`, users can tap to vote.

**Endpoint**: `POST /battle/vote?userId={currentUserId}`
**Body**:
```json
{
  "videoId": "the-video-id",
  "votedFor": "creator" // or "challenger"
}
```

*Important API Rules to Handle in UI*:
- Users can only vote ONCE per battle. If they try to vote again, the server responds with `{status: false, message: "You have already voted..."}`.
- Accounts younger than 24 hours cannot vote (protects against bot farms).
- The success response will contain updated `creatorVotes` and `challengerVotes` for you to immediately update the local UI count.

## 5. Real-Time Socket Updates (Live Voting Bars)
When a vote is cast anywhere in the system, the server emits a socket event. Listen to this to update percentage bars dynamically without refreshing.

**Event Name**: `battle:update`
**Payload structure**:
```json
{
  "videoId": "64f1a2...",
  "creatorVotes": 150,
  "challengerVotes": 85
}
```

**Event Name**: `battle:ended`
Emitted when the 24-hour timer expires and the backend cron job resolves the battle. Show the winner animation!
**Payload structure**:
```json
{
  "videoId": "64f1a2...",
  "winnerId": "64b5xyz..."
}
```

## 6. Profile Gamification
Users now have a new profile stat: `battlesWon`. Display this prominently on their profile screen to gamify the experience and encourage more battle creation.
