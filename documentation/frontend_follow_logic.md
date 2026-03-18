# Frontend Documentation: Live Chat Follow Status Logic

This document explains how the frontend should implement the visibility of the "plus button" (follow button) for the host and guest speakers in a live chat room.

## 1. Initial Synchronization

When a user joins a live room using the `join-live` socket event, the backend returns a `liveRoomConnect` event containing the initial room state.

### Socket Event: `join-live` -> `liveRoomConnect`
**Event Data Structure:**
```json
{
  "liveType": 1,
  "maxSpeakers": 8,
  "speakerEntryCost": 10,
  "hostUserId": "65e...",
  "name": "Host Name",
  "image": "...",
  "speakers": [
    {
      "userId": "65f...",
      "name": "John Doe",
      "image": "...",
      "socketId": "...",
      "isMicOn": true,
      "isCamOn": true
    }
  ],
  "followedSpeakerIds": [
    "65f...", 
    "66a..."
  ],
  "moderatorList": ["65f..."]
}
```

**Implementation Strategy:**
1.  Store the `followedSpeakerIds` array in your local state (e.g., a `Set` or `List` in a GetX/Provider controller).
2.  Maintain this list throughout the live session.

## 2. Plus Button Visibility Logic

For any user (Host or Speaker) shown in the UI:

```dart
// Logic in Dart/Flutter
bool shouldShowPlusButton(String targetUserId) {
  // 1. Don't show for self
  if (targetUserId == currentUserId) return false;
  
  // 2. Hide if already following
  if (followedSpeakerIds.contains(targetUserId)) return false;
  
  // 3. Otherwise show
  return true;
}
```

## 3. Handling Mid-Session Speaker Updates

When the speaker list changes (e.g., someone joins), the backend emits `speakerListUpdate`.

### Socket Event: `speakerListUpdate`
**Event Data:** `List<Speaker>`

**Logic:**
Since you already have the `followedSpeakerIds` list from the initial connection, you can simply re-apply the `shouldShowPlusButton` check against the new speakers' `userId`s.

## 4. Updating Follow Status (Real-time)

When the user clicks the "Plus Button":
1.  Call the `followUnfollowUser` REST API.
2.  If the response returns `isFollow: true`:
    *   Add the `toUserId` to your local `followedSpeakerIds` list.
    *   This will automatically trigger UI updates (if using reactive state) to hide the plus button for that user.

---

> [!TIP]
> Always check the `userId` of the speaker, not the `socketId`, as the `followedSpeakerIds` list uses database ObjectIDs.
