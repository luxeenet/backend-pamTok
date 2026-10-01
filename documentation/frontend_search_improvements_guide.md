# Frontend Implementation Guide: Advanced Search Enhancements

This document outlines the implementation details for the latest search dialog improvements, focusing on user interactions, business logic, and UI consistency.

## 1. User Search Results & Following

### Follow Status Integration
The `advancedSearch` API now returns an `isFollowing` (Boolean) field for each user.

- **Objective**: Hide the "Follow" button if the user is already being followed or if the user is searching for themselves.
- **Logic**:
  ```javascript
  // Inside User Result Item
  const showFollowButton = !user.isFollowing && user._id !== currentUserId;
  ```

### Follow Action
When the "Follow" button is clicked:
- **API**: `POST /client/followerFollowing/followUnfollowUser`
- **Query Params**: `fromUserId`, `toUserId`
- **UX Flow**: 
  1. Trigger API call.
  2. On success (`status: true`), hide the button or change it to a "Following" state (preferred: hide/remove to match user requirement).
  3. Optionally show a micro-toast: "You are now following @username".

### User Profile Access
- **Interaction**: Clicking the **Username**, **Name**, or **Avatar**.
- **Action**: Open the **Profile Dialog** (e.g., `showGeneralDialog(context, UserProfileDialog(userId: user._id))`). 
- **Goal**: Maintain the search context by using a dialog instead of full-page navigation where possible.

---

## 2. Reels & Hashtag Interactions

### Reel Playback
- **Interaction**: Clicking a Reel thumbnail in the search grid.
- **Action**: Navigate to the **ReelView** or **Full Screen Player**.
- **Data**: Pass the `videoId` or the full `video` object to the player.

### Hashtag Discovery
- **Interaction**: Clicking a Hashtag item.
- **Action**: Navigate to a **Hashtag Results Feed**.
- **API**: `GET /client/hashTag/videoByHashTag` (or `videosOfHashTag`)
- **Params**: `hashTagId`, `userId`
- **Goal**: Show all videos associated with that hashtag in a scrollable feed.

---

## 3. Search History UI Polish

### Visibility Fix
Recent search keywords must be clearly visible against the glassmorphism backdrop.

- **Styling Requirements**:
  ```css
  /* Example styles for Flutter/React Native/Web */
  .search-history-text {
    color: #FFFFFF; /* High contrast white */
    font-size: 16px;
    font-weight: 500;
  }
  
  .history-item-container {
    background: rgba(255, 255, 255, 0.1);
    border-radius: 20px;
    padding: 8px 16px;
    margin: 4px;
  }
  
  .history-label {
    color: #AAAAAA;
    text-transform: uppercase;
    font-size: 12px;
  }
  ```

---

## 4. Integration Checklist

- [ ] Verify `isFollowing` is used to toggle "Follow" button visibility.
- [ ] Implement `followUnfollowUser` call with optimistic state update.
- [ ] Bind Avatar/Username clicks to the Profile Dialog.
- [ ] Connect Reel thumbnails to the Reel Player.
- [ ] Connect Hashtags to the Hashtag Video Feed API.
- [ ] Apply high-contrast styles to Search History items.
