# Search Dialog Implementation Guide

This guide provides the necessary details for the frontend team to implement the new **Advanced Search Dialog**. This feature replaces the traditional search screen with a more dynamic, overlay-based experience.

## UX Design Principles

- **Dialog-First**: The search interface should be a full-screen dialog or a persistent bottom sheet that overlays the current screen.
- **Micro-Animations**: Use smooth transitions (scale/fade) when opening the dialog.
- **Glassmorphism**: Use a blurred background (`backdrop-filter: blur(10px)`) to provide context of the previous screen.
- **Real-time Feedback**: Show shimmer effects while fetching results.

---

## 1. Search History (Initial State)

When the search dialog is opened and the input is empty, show the user's recent search keywords.

### Fetch History
- **Endpoint**: `GET /client/advancedSearch/history`
- **Query Params**: `userId`
- **Format**: List of keyword chips or rows.
- **Action**: Clicking a keyword should populate the search bar and trigger a search.

### Clear History
- **Endpoint**: `DELETE /client/advancedSearch/history`
- **Query Params**: `userId`
- **Action**: Removes all keywords from the view.

---

## 2. Advanced Search (Unified Results)

As the user types (debounce for 300ms), call the advanced search API.

### Search API
- **Endpoint**: `GET /client/advancedSearch/advanced`
- **Query Params**: `userId`, `keyword`

### Response Structure
The API returns results categorized into `users`, `reels`, and `hashtags`.

```json
{
  "status": true,
  "message": "Search results fetched successfully.",
  "data": {
    "users": [
      {
        "_id": "...",
        "name": "User Name",
        "userName": "@username",
        "image": "...",
        "isVerified": true,
        "followers": 1200,
        "isFollowing": false
      }
    ],
    "reels": [
      {
        "_id": "...",
        "caption": "Cool video",
        "videoUrl": "...",
        "videoImage": "...",
        "viewCount": 5000,
        "userId": { "name": "Creator", "userName": "@creator" }
      }
    ],
    "hashtags": [
      {
        "_id": "...",
        "hashTag": "#trending"
      }
    ]
  }
}
```

---

## 3. UI Implementation Details

### Result Categorization
Display results in a tabbed view or a vertically scrollable list with distinct headers:
1.  **Users**: Circular avatars, "Follow" button.
    - **Follow Button Visibility**: 
        - Show "Follow" only if `isFollowing == false`.
        - If the user clicks Follow, call `POST /client/followerFollowing/followUnfollowUser?fromUserId={loggedID}&toUserId={targetID}`.
        - Upon success, hide the follow button immediately (or change to a "Following" state/hidden as per UX).
    - **Profile Dialog**: Clicking the **Username** or **Avatar** should open the `UserProfileDialog` instead of navigating to a full page (to keep the search context).
2.  **Reels**: 3-column grid of thumbnails.
    - **Action**: Clicking a reel thumbnail should navigate to the **ReelView** player to play that specific video.
3.  **Hashtags**: List item with hashtag icon.
    - **Action**: Clicking a hashtag should navigate to a **Hashtag Detail View** or a filtered search results page showing all videos for that hashtag.
    - **API for Hashtag Videos**: `GET /client/hashTag/videosOfHashTag?hashTagId={id}&userId={loggedId}`.

### Search History Visibility Fix
To ensure search history text is clearly visible, use the following styling:
```css
.search-history-item {
  color: #FFFFFF; /* High contrast for dark mode */
  font-size: 14px;
  font-weight: 500;
  opacity: 0.9;
}

.search-history-label {
  color: #B0B0B0;
  text-transform: uppercase;
  letter-spacing: 1px;
}
```

### Shimmer Loading
While `isLoading == true`, show:
- Skeleton for users (Circle + 2 Text lines).
- Skeleton for reels (Rectangular blocks in 3-column grid).

### Dialog Backdrop
```css
.search-dialog-overlay {
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(15px);
  -webkit-backdrop-filter: blur(15px);
}
```

---

## 4. Integration Checklist

- [ ] Implement debounced search input (300-500ms).
- [ ] Handle "Empty" state when no results are found.
- [ ] Sync search history keywords in real-time after a successful search.
- [ ] Ensure smooth transitions when entering/exiting the dialog.
