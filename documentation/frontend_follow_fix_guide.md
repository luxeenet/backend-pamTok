# Frontend Guide: Fixing Follow Sync & Profile Recommendations

This guide provides specific instructions for frontend developers to resolve issues with the Follow button state across the Reels feed and persistent profiles in the recommendation list.

## 1. Using Explicit Follow/Unfollow Actions

To prevent accidental "unfollows" caused by stale UI state (where a user is already followed but the button still says "Follow"), the backend now supports an explicit `action` parameter.

**Endpoint:** `GET /followerFollowing/followUnfollowUser`

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `fromUserId` | `String` | Yes | Current logged-in user ID. |
| `toUserId` | `String` | Yes | ID of the creator being followed/unfollowed. |
| `action` | `String` | **Highly Recommended** | Use `follow` to ensure a follow action, or `unfollow` to ensure an unfollow action. |

### Why use `action`?
- **Without `action`**: The API toggles. If the UI is stale and the user is already followed, clicking "Follow" will UNFOLLOW them.
- **With `action=follow`**: If the user is already followed, the API returns success (`isFollow: true`) without performing an unfollow.

---

## 2. Local State Synchronization (Reels Feed)

When a user successfully follows or unfollows a creator, the frontend MUST synchronize the state across all visible and cached items in the current session.

### Implementation Checklist:
1.  **Intercept Success**: After a successful `followUnfollowUser` call.
2.  **Update Local Store**: Loop through the current list of reels in your `ReelsController` or `FeedProvider`.
3.  **Match by `userId`**: Find every reel where `item.userId == targetedUserId`.
4.  **Update `isFollowing`**: Update the `isFollowing` boolean for every matched item.
5.  **Notify Listeners**: Trigger a UI refresh so all "Follow" buttons for that creator update simultaneously.

---

## 3. Handling Profile Recommendations

The "Profile Recommendation" cards inside the horizontal list should be treated as "one-time" interaction items.

### The "Profile Gone" Requirement:
1.  **Immediate Removal**: When the user clicks "Follow" on a profile card, call the API with `action=follow`.
2.  **Local UI Update**: Immediately remove that specific card from the horizontal list in your local state.
3.  **Backend Filtering**: Any subsequent fetch for recommendations (refresh or pagination) will automatically exclude that user as the backend filters based on the updated follow list.

### Refilling the List (Optional):
If removing cards makes the horizontal list too short:
- Use the `RecommendationService` paginated endpoint to request more candidates.
- Ensure the `followingList` passed to any recommendation API call is updated to include the new follow.
