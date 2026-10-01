# Frontend Integration Guide: Follow Button in Reel View

This guide explains how to implement the "Follow" button in the Reel view (and other feeds) using the newly added backend support.

## Backend Changes

The following APIs now include an `isFollowing` field (Boolean) in their response objects:
- `GET /client/video/getAllVideos`
- `GET /client/video/videosOfUser`
- `GET /client/post/getAllPosts`
- `GET /client/post/postsOfUser`
- `GET /client/advancedSearch` (both `users` and `reels` results)

## Implementation Logic

### 1. Visibility Condition
The "Follow" button should only be shown if:
- The viewer is logged in.
- The viewer is NOT the creator of the reel.
- The viewer is NOT already following the creator.

**Pseudo-code:**
```javascript
const showFollowButton = (currentUserId && 
                         video.userId !== currentUserId && 
                         video.isFollowing === false);
```

### 2. Interaction (Follow Action)
When the user clicks the "Follow" button:
1.  **Immediate UI Update**: Hide the button immediately (optimistic UI) or set `isFollowing` to `true` locally.
2.  **API Call**: Call the `followUnfollowUser` endpoint.

**Endpoint details:**
- **URL**: `POST /client/followerFollowing/followUnfollowUser`
- **Query Params**:
    - `fromUserId`: ID of the logged-in user (viewer).
    - `toUserId`: ID of the creator to follow.

### 3. "Suddenly Disappear" Effect
To achieve the requirement where the button "suddenly disappears" upon clicking:
- Use a simple state variable to track the following status locally within the reel component.
- When the follow button is clicked, trigger an animation (e.g., fade out or scale down) and then remove it from the DOM.

**Example (React/Flutter style):**
```javascript
// State management
const [isFollowingLocal, setIsFollowingLocal] = useState(video.isFollowing);

const handleFollow = async () => {
    // Optimistic Update
    setIsFollowingLocal(true);
    
    try {
        await api.post('/client/followerFollowing/followUnfollowUser', {
            params: { fromUserId, toUserId: video.userId }
        });
        // Success: Button remains hidden because isFollowingLocal is true
    } catch (error) {
        // Rollback on error
        setIsFollowingLocal(false);
        toast.error("Failed to follow user");
    }
};

// UI Render
{ !isFollowingLocal && <FollowButton onClick={handleFollow} /> }
```

## Real-time Sync
Since the APIs now return the `isFollowing` status, any fresh fetch (e.g., pull-to-refresh) will reflect the correct status based on the backend data. For a truly real-time feel across the app, consider using a global state (e.g., Redux, Provider) or a Socket.io event if necessary, though local component state is usually sufficient for the "disappearing" effect.
