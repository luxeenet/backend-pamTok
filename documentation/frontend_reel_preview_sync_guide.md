# Frontend Guide: Real-Time Reel Engagement Metrics

This guide outlines the standardized fields for displaying reel views, likes, and comments (messages) across the application. These fields are now calculated in real-time on the backend.

## 1. Standardized Fields

Regardless of the API used, always use the following fields to display reel engagement metrics in your previews and players:

| Field Name | Description | Type | Notes |
| :--- | :--- | :--- | :--- |
| `viewCount` | Total real-time views | Number | Always present in Feed, Search, and Profile. |
| `likeCount` | Total real-time likes | Number | Formerly `totalLikes` in some APIs. |
| `commentCount`| Total real-time comments | Number | Formerly `totalComments` in some APIs (often labeled "Messages" in UI). |

## 2. Supported APIs

The following APIs have been synchronized to provide these fields consistently:

### A. Advanced Search
- **Endpoint**: `GET /client/advancedSearch/advanced`
- **Reels Array**: `data.reels[]`
- **Fix**: Previously returned 0 for some counts; now uses real-time aggregation.

### B. Profile Reels (User Videos)
- **Endpoint**: `GET /client/video/videosOfUser`
- **Videos Array**: `data[]`
- **Fix**: Added `viewCount` explicitly to fix the "missing views" issue in profile previews.

### C. Global Feed
- **Endpoint**: `GET /client/video/getAllVideos`
- **Videos Array**: `data[]`
- **Status**: Already consistent, provides both `viewCount` and `totalLikes`/`totalComments`.

## 3. Implementation Checklist

- [ ] Update **Reel Preview Component** to use `viewCount` instead of `totalViews`.
- [ ] Update **Reel Preview Component** to use `likeCount` instead of `totalLikes`.
- [ ] Update **Reel Preview Component** to use `commentCount` instead of `totalComments`.
- [ ] Ensure the Search result reel thumbnails display these numbers overlaying the thumbnail or in the info section.

## 4. UI Example (Reel Preview Overlay)

```css
/* Styling for the engagement counts on the reel thumbnail */
.reel-stats-overlay {
  position: absolute;
  bottom: 8px;
  left: 8px;
  display: flex;
  gap: 12px;
  color: #FFFFFF;
  text-shadow: 0px 0px 4px rgba(0,0,0,0.5);
  font-size: 12px;
  font-weight: bold;
}
```

By standardizing on these names, you can use a single reusable component for reel previews across the entire app.
