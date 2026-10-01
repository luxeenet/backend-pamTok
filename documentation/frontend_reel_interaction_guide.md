# Frontend Integration Guide: Reel Clickables & Previews

This guide explains how to implement interactive captions (clickable hashtags/mentions) and link previews in Reel views, leveraging the new rich metadata provided by the backend.

## 1. Caption Processing (Clickable Tags)

The backend now stores `mentions` and `hashtags` based on the Reel's caption. To render these dynamically in the UI:

### Regex Patterns
Use these patterns to identify tags in the `caption` string:
- **Hashtags**: `/#(\w+)/g`
- **Mentions**: `/@(\w+)/g`

### Expected Interactions
- **On @mention Click**:
  - Show the associated profile dialog/bottom sheet.
  - Payload: Clicked username (e.g., `paul`).
- **On #hashtag Click**:
  - Navigate to the **Explore Hashtag** or **Hashtag Details** screen.
  - Payload: Clicked hashtag name (e.g., `gaming`).

---

## 2. Link Previews

The `Video` object now includes a `linkMetadata` field if a URL was found in the caption.

### Data Structure
```json
"linkMetadata": {
  "title": "Example Title",
  "image": "https://example.com/image.jpg",
  "description": "Example description...",
  "url": "https://example.com"
}
```

### UI Implementation
- If `linkMetadata.url` is present and not empty, render a small **Link Preview Card** at the bottom of the caption area.
- clicking the card should open the URL in the in-app browser or system browser.

---

## 3. Real-Time Sync

When a video's caption is updated via `PATCH /client/video/updateVideoByUser`, the `linkMetadata`, `mentions`, and `hashtags` are automatically re-processed and returned in the response. Ensure the UI updates immediately to reflect these changes.

> [!TIP]
> Use a library like `react-native-clickable-text` or similar for your platform to easily handle the regex-based styling and click events within the caption component.
