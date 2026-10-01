# Frontend Implementation: Optimistic Comment Updates & Real-Time Sync

To improve performance and user experience, the comment system now supports **Optimistic Updates** and **Real-Time Synchronization**. This prevents the "heavy loading" caused by re-fetching the entire comment list after every submission.

## 1. Comment Submission (Optimistic Update)

When a user sends a comment, **do not** call the `getComments` API again upon success. Instead, use the populated `postOrVideoComment` object returned by the server to update your local state immediately.

### API Response Structure
The `commentOfPostOrVideo` API now returns a fully populated comment object:

```json
{
  "status": true,
  "message": "Comment passed on post.",
  "postOrVideoComment": {
    "_id": "65f...",
    "userId": {
      "_id": "65a...",
      "name": "John Doe",
      "userName": "johndoe",
      "image": "https://...",
      "isVip": true
    },
    "commentText": "Great video!",
    "createdAt": "2024-03-20T10:00:00Z",
    ...
  }
}
```

### React/Flutter Logic Example
1.  **Request**: Send the comment.
2.  **Success**: Take `postOrVideoComment` from the response.
3.  **Update UI**: Append this object to the top (or bottom) of your existing comment list state.
4.  **Clear Input**: Reset the text field.

> [!TIP]
> This makes the interaction feel instantaneous and saves bandwidth.

---

## 2. Real-Time Synchronization (Socket.io)

To ensure other users see new comments without refreshing, listen for the global `comment:new` event.

### Socket Event: `comment:new`
This event is emitted whenever *any* user adds a comment to a post or video.

#### Listener Implementation
```javascript
socket.on("comment:new", (newComment) => {
  // 1. Check if the comment belongs to the currently viewed post/video
  if (newComment.postId === currentPostId || newComment.videoId === currentVideoId) {
    
    // 2. Check if the comment is NOT from the current user (to avoid duplicates)
    if (newComment.userId._id !== currentUserId) {
      
      // 3. Append to existing comment list
      setComments((prev) => [newComment, ...prev]);
      
      // 4. (Optional) Show a small notification or scroll to new comment
    }
  }
});
```

---

## 3. Key Benefits
- **Zero Re-fetching**: No more "heavy loading" indicators after sending a comment.
- **Lower Server Load**: Reduces API calls by 50% for active commenters.
- **WhatsApp-like Experience**: Comments appear for all users instantly in real-time.

---

## 4. Reel Battle Comments (Legacy)
The `battle:comment` event still exists for legacy compatibility in Reel Battles, but it is recommended to transition to `comment:new` as it provides a more consistent interface across the app.
