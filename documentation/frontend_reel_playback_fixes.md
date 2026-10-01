# Frontend Integration Guide: Reel Playback & Loading Fixes

This guide provides solutions for common issues in the PamTok/Shortie reel player, focusing on background playback and smooth loading.

## 1. Background Playback Fix
**Issue**: Reels keep playing when the user navigates to Search, Messaging, or the Create Reel screen.

### Solution: Navigation Lifecycle Hooks
Ensure the reel player pauses or stops when the screen is no longer in focus.

#### React Native (React Navigation):
Use the `useFocusEffect` hook to manage playback state.

```javascript
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback } from 'react';

function ReelPlayer({ isPlaying, onPause }) {
  useFocusEffect(
    useCallback(() => {
      // Screen is focused
      return () => {
        // Screen is unfocused - PAUSE VIDEO HERE
        onPause(); 
      };
    }, [onPause])
  );

  return (
    // Video component
  );
}
```

#### Flutter:
Use `RouteObserver` or check `ModalRoute.of(context).isCurrent`.

### Recommended Strategy: Global Playback Manager
Maintain a `currentPlayingVideoId` in your global state (Redux/Zustand).
- When navigating to a non-reel screen, set `currentPlayingVideoId` to `null`.
- The `ReelItem` component should listen to this state and only play if its ID matches.

---

## 2. Reel Preview Loading Fix
**Issue**: Reel previews sometimes get stuck in a loading state.

### Solution A: Standardized Field Sync
Ensure you are using the new real-time engagement fields. The backend now consistently returns:
- `viewCount` (instead of `totalViews`)
- `likeCount` (instead of `totalLikes`)
- `commentCount` (instead of `totalComments`)

*If your UI waits for `totalLikes` and it's missing, it might stay in a "loading" state.*

### Solution B: Adaptive Quality Fallback
The backend now supports `videoUrl720p`. If your player doesn't support automatic resolution switching, ensure you use the `videoUrl` field as the default, as it now contains the optimized result based on `networkSpeed` (passed as a query param).

**Example API Call**:
`GET /client/video/getAllVideos?userId=...&networkSpeed=high&automatic=true`

### Solution C: Pagination & Prefetching
Use the `pagination` object returned by the API to pre-cache the next batch of videos.

```json
"pagination": {
  "hasMore": true,
  "nextStart": 2,
  "totalAvailable": 120
}
```
**Tip**: When the user is at the 5th video of a 10-video page, trigger the fetch for `nextStart`.

---

## 3. "Use This Sound" Editor Fix
**Issue**: Editor says "unable to open" when using a reused sound.

### Backend Update
The backend now populates the following fields for reused sounds automatically:
- `songTitle`: "Original Sound - [Creator Name]"
- `singerName`: "[Creator Name]"
- `songImage`: Creator's profile image.

**Frontend Action**:
- If `isOriginalSound` is `false`, the audio source is the `videoUrl` of the video the user is viewing.
- The editor should use these metadata fields to display sound info.
