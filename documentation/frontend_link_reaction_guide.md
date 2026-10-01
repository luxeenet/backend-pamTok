# Frontend Integration Guide: Enhanced Comment Features

This guide explains how to implement Hashtag Autocomplete, Link Previews, and Reactions in the PamTok application.

---

## 1. Hashtag Autocomplete

When a user types `#` in the comment box, call the `hashtagDrop` endpoint to fetch available hashtags.

- **Endpoint**: `GET /client/hashtag/hashtagDrop`
- **Query Parameter**: `hashTag` (The string being typed after `#`)
- **Query Parameter**: `userId` (Logged-in User ID)
- **Response**: List of hashtags with usage counts.

### Usage Pattern
1. Listen for text input.
2. If the last word starts with `#`, trigger search after 2-3 characters.
3. Show a dropdown or list of suggested hashtags.
4. When selected, replace the typed string with the selected `#hashtag`.

---

## 2. Clickable Links and Link Previews

The backend now automatically parses links in comments and fetches metadata (Title, Image, Description).

### Comment Retrieval
The `getpostOrvideoComments` response now includes a `linkMetadata` object for each comment if a link was found.

```json
{
  "linkMetadata": {
    "title": "Example Domain",
    "image": "https://example.com/og-image.jpg",
    "description": "This domain is for use in illustrative examples...",
    "url": "https://example.com"
  }
}
```

### UI Implementation
- **Clickable Links**: Use a library like `react-native-hyperlink` or a regex-based parser to wrap links in the comment text with Touchable/Anchor tags.
- **Link Preview Card**: If `linkMetadata` is present and not null, render a small preview card below the comment text showing the title, image (if any), and description.

---

## 3. Facebook-style Reactions

Reactions allow users to engage with comments beyond a simple "Like".

- **Endpoint**: `POST /client/postOrvideoComment/reactToComment`
- **Headers**: `SecretKey`, `Content-Type: application/json`
- **Body**:
  ```json
  {
    "userId": "658af...",
    "commentId": "659bc...",
    "reactionType": "love"
  }
  ```
- **Valid Types**: `like`, `love`, `haha`, `wow`, `sad`, `angry`.

### 3.1 Fetching Reactors (User List)
When a user clicks on a reaction emoji, use this endpoint to show the list of users who reacted.

- **Endpoint**: `GET /client/postOrvideoComment/getCommentReactors`
- **Query Parameters**:
  - `commentId`: The ID of the comment.
  - `reactionType`: (Optional) Filter by specific type (e.g., `"love"`) or use `"all"` / omit for all users.
- **Response**:
  ```json
  {
    "status": true,
    "reactors": [
      {
        "userId": "658af...",
        "name": "John Doe",
        "userName": "johndoe",
        "userImage": "url...",
        "reactionType": "love",
        "isVerified": false
      }
    ]
  }
  ```

### Interaction Logic
- **Add/Update**: Calling the endpoint with a reaction type will add or update the user's reaction.
- **Remove (Unlike)**: Calling the endpoint with the **same** reaction type the user already has will remove it.
- **User Profiles**: The `userId` and `userName` in the reactor list should be clickable to open the user's profile dialog.

---

## 4. Notifications and Deep Linking

Users receive notifications for `REACTION`, `POSTCOMMENT`, and `MENTION`.

### Payload Structure
All comment-related notifications now include a `commentId` in the FCM `data` payload.

```json
{
  "type": "REACTION",
  "contentId": "POST_OR_VIDEO_ID",
  "commentId": "SPECIFIC_COMMENT_ID"
}
```

### Deep Linking & Highlighting Implementation
1. **Navigate**: When a notification is clicked, navigate to the specific Post or Video defined by `contentId`.
2. **Scroll**: Once comments are loaded, search for the `commentId` in the list and scroll to it.
3. **Highlight**: Apply a visual highlight to the associated comment (e.g., a subtle background color fade or a border pulse) so the user can immediately identify which comment the notification was about.
