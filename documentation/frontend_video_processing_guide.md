# Frontend Integration Guide: Video Processing Visibility

This guide explains the changes made to the Video API to prevent unprocessed videos from appearing in the feeds and how the frontend should handle the new `isProcessing` state.

## 1. The `isProcessing` Flag
A new field `isProcessing` (Boolean) has been added to the `Video` object.

| Field | Type | Description |
| :--- | :--- | :--- |
| `isProcessing` | Boolean | `true` if the video is still being compressed, moderated, or uploaded to storage. `false` once ready for public viewing. |

## 2. API Filtering (Automatic)
The backend now **automatically filters out** videos where `isProcessing: true` in the following endpoints:
- `GET /client/video/getAllVideos` (For You, Following, Popular)
- `GET /client/video/videosOfUser` (User Profile)
- `GET /client/advancedSearch` (Search Results)
- `GET /client/hashTag/videosOfHashTag` (Hashtag Feed)

**Note**: This means the video will simply not appear in these lists until it is fully processed.

## 3. Recommended Frontend Handling

### A. Upload Success Screen
When the `uploadvideo` API returns success, it means the video record has been created and background processing has started. 
- **Action**: Show a "Processing Video..." notification or a progress bar. 
- **User Expectation**: Tell the user that their video will appear on their profile shortly.

### B. Profile Refresh
If a user navigates to their profile immediately after uploading:
- They might see that the video is missing.
- **Action**: You can implement a local "Optimistic UI" state where you show the video with a "Processing" overlay if it was just uploaded in the current session.
- **Alternatively**: The current implementation simply hides it until ready to ensure a smooth, high-quality experience without "blank" or "black" video players.

## 4. Verification
You can verify the state by checking the `isProcessing` field in the response of the `uploadvideo` API. It will always be `true` in the immediate response.

```json
{
  "status": true,
  "message": "Video has been uploaded. Processing in background.",
  "data": {
    "isProcessing": true,
    ...
  }
}
```
