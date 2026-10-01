# Story & Chat Reply Integration Guide

This guide describes how to integrate the updated Story (Status) and Chat Reply features.

## 1. Story (Status) Creation
**Endpoint:** `POST /client/status/create`
**Content-Type:** `multipart/form-data`

### Parameters:
- `userId` (String, Required): ID of the user creating the story.
- `type` (Number, Required):
    - `1`: Text story (Words story)
    - `2`: Image story
    - `3`: Video story
- `text` (String): Caption for image/video stories, or the main text for words stories.
- `content` (String): 
    - For `type: 1`, provide a hex background color (e.g., `#FF5733`).
    - For `type: 2/3`, this will be automatically populated with the file URL by the server.
- **Files (Supported field names):**
    - `image` or `videoImage`: For image stories.
    - `video` or `videoUrl`: For video stories.

> [!NOTE]
> All stories (text, image, video) pass through automated content moderation. If sensitive text or NSFW visual content is detected, the request will return `status: false` with a descriptive message.

---

## 2. Retrieving Stories (WhatsApp Style)
**Endpoint:** `GET /client/status/getFollowed`
**Query Parameters:**
- `userId` (String, Required): The ID of the currently logged-in user.

### New Response Structure:
The API now returns a pre-calculated structure to minimize frontend processing and prevent UI lagging.

```json
{
  "status": true,
  "message": "Statuses retrieved successfully.",
  "data": {
    "loginUserStatus": {
      "user": { "_id": "...", "name": "...", "image": "..." },
      "stories": [ ... ],
      "thumbnail": "...",
      "hasStatus": true
    },
    "followedStatuses": [
      {
        "user": { "_id": "...", "name": "...", "image": "..." },
        "stories": [ ... ],
        "thumbnail": "..."
      },
      ...
    ]
  }
}
```

### Implementation Best Practices:

#### A. "My Status" Circle (Leftmost)
- **Data Source**: Use `data.loginUserStatus`.
- **Thumbnail**: 
    - If `loginUserStatus` is NOT null, display `thumbnail` as a blurred preview.
    - If `thumbnail` is a hex color (starts with `#`), use it as the background for the text preview.
- **Click Actions**:
    - **Main Circle**: If `loginUserStatus` exists, open `StatusViewerView`. If it's null, open `onCreateStatus`.
    - **"+" Overlay**: Always open `onCreateStatus`.

#### B. Followed Status List (Horizontal Scroll)
- **Data Source**: Use `data.followedStatuses`.
- **Filtering**: No filtering required! The backend automatically excludes the login user from this list to avoid duplication.
- **Thumbnail**: Use the provided `thumbnail` field. It contains the most recent story's media URL (or background color for text stories).
- **Click Action**: Open `StatusViewerView` with the clicked user's status data.

### View Tracking:
**Endpoint:** `POST /client/status/view`
- `statusId` (String): ID of the story being viewed.
- `userId` (String): ID of the viewer.

To show views to the creator:
The `UserStatus` object contains a `viewers` array. The count of this array represents total views.

---

## 3. Story Replies (Chat Integration)
When a viewer replies to a story, it should be sent as a chat message.

**Endpoint:** `POST /client/chat/createChat`
**Content-Type:** `application/json` (or `multipart/form-data` if sending media)

### New Parameter:
- `statusId` (String, Optional): The ID of the story being replied to.

### Behavior:
- The backend will save the `statusId` in the message record.
- This allows the chat UI to display the original story context above the reply, similar to WhatsApp.

---

## 4. Chat UI Improvements
To match WhatsApp-style UI:
- Tapping the preview should open the story for viewing.
- The `statusId` should be sent in `POST /client/chat/createChat` to link the reply.

---

## 5. Video Editing & Trimming (IMPORTANT)
Before uploading a video story, the frontend **MUST**:
1.  **Use the Reels Editor**: Open the same video editor used for Reel uploading to ensure a consistent experience.
2.  **Trim Limit**: Enforce a strict **30-second** trim limit for status videos.
3.  **Preview Screen**: Show a preview screen where the user can see the trimmed video and add a caption before final posting.
4.  **Backend Optimization**: Note that the backend will automatically optimize/compress the video and images in the background to save storage. The initial response from `POST /client/status/create` will return `content: "processing"`.

---

## 6. Deleting Stories
Users can delete their own stories.

**Endpoint:** `DELETE /client/status/delete`
**Parameters (Query):**
- `statusId` (String, Required): The ID of the status to delete.
- `userId` (String, Required): The ID of the user (creator) performing the deletion.

### Logic:
- The backend verifies that the `userId` matches the story creator.
- All associated media files (original, optimized, and thumbnails) are automatically removed from storage.
- The record is removed from the database.
- The record is removed from the database.

---

## 7. WhatsApp-Style Story Reply Rendering (UI Only)
To achieve the "WhatsApp" look for story replies, follow these rendering rules in the chat bubble:

### A. Data Structure
Each message from `GET /client/getOldChat` now includes a populated `statusId` object:
```json
"statusId": {
    "_id": "...",
    "type": 3,      // 1: Text, 2: Image, 3: Video
    "content": "...", 
    "thumbnail": "...",
    "text": "Original story caption"
}
```

### B. UI Component Layout
Render a "Reply Block" above the actual message text inside the bubble:
1.  **Container**: 
    - Background: Slightly lighter/darker than bubble color (e.g., `#F0F0F0` for white bubbles).
    - Border-radius: 8dp.
    - Padding: 8dp.
    - **Accent Bar**: Add a 4dp wide vertical line on the leftmost edge (e.g., `#075E54` for WhatsApp green).
2.  **Left Section (Flex 1)**:
    - **Header**: "Story" or user name in bold/colored text.
    - **Content**: The `statusId.text` (limited to 1 or 2 lines). If no text, show "Photo" or "Video" based on `type`.
3.  **Right Section (Fixed size)**:
    - If `type` is 2 or 3, show a 40x40dp `thumbnail` (or `content` for images).
    - Use `BoxFit.cover` and rounded corners.

### C. Click Action
- Tapping the entire Reply Block should open the status viewer for that specific `statusId`.
