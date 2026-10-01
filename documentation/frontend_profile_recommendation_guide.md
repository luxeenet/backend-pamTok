# Frontend Integration Guide - Horizontal Profile Recommendations

To enhance user discovery, the Reels Feed API (`/video/getAllVideos`) now injects a **Horizontal Profile Recommendation List** directly into the list of reels. 

## 1. Identification
A horizontal recommendation list object is identified by the flag:
`isProfileRecommendationList: true`

When scrolling through the feed array, if an item has this flag, you should **render a Horizontal Scrollable List** (Carousel) of profile cards instead of a single video reel item.

---

## 2. Response Object Structure

### A. List Object (In Feed)
```json
{
  "_id": "rec_list_171345...",          // Unique ID for list rendering
  "isProfileRecommendationList": true,  // DISCRIMINATOR
  "profiles": [ ... ],                  // Array of Initial Profile Objects (see below)
  "pagination": {
    "page": 1,
    "limit": 10,
    "hasMore": true
  }
}
```

### B. Profile Object (Inside List)
```json
{
  "_id": "64ef0aae...",
  "isProfileRecommendation": true,
  "userId": "64ef0aae...",
  "name": "Jane Doe",
  "userName": "@janedoe",
  "userImage": "https://cdn...",
  "followers": 1420,
  "likes": 5300,
  "battles": 12,
  "description": "Recommended because they are near you.", 
  "isFollowing": false
}
```

---

## 3. UI/UX Specifications

### A. Horizontal Carousel
- The item should occupy the full height (or a significant portion) of the reel container.
- Use a horizontal scroll view (Snap Carousel) to allow users to swipe through profiles.
- Each profile card should show the avatar, name, metrics, and a **Follow** button.

### B. "Load More" Logic
As the user scrolls to the end of the horizontal list, fetch more profiles using the new endpoint:
**Endpoint**: `GET /client/user/getRecommendationList?userId=YOUR_ID&page=NEXT_PAGE`

**Success Response**:
```json
{
  "status": true,
  "recommendations": [ ... ],
  "total": 50,
  "hasMore": true
}
```

### C. Remove on Follow
When a user clicks the **Follow** button on a profile card:
1.  **Trigger API**: Call `/followerFollowing/followUnfollowUser`.
2.  **Immediate UI Feedback**: **Animate the profile card disappearing** from the horizontal list immediately (e.g., shrink or fade out).
3.  **Layout Update**: The adjacent cards should slide over to fill the gap.

### D. Interaction Handlers
- **Tap Avatar/Name**: Open the full profile dialog or navigate to the profile screen.
- **Empty List**: If all profiles are followed/removed, you may choose to hide the entire `isProfileRecommendationList` item from the feed.

---

## 4. Injection Timing
The recommendation list is injected **once per session** normally at **Index 5** (after the first 5 videos) on Page 1 of the feed. This ensures high visibility without disrupting the initial engagement of the for-you algorithm.

