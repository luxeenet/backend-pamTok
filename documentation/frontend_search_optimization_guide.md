# Frontend Search Optimization & Stability Guide

This guide outlines the necessary changes to the Search module to fix performance issues, lag, and crashes, while providing a professional user experience.

## 1. Architectural Changes: Search Triggering

To eliminate lag and prevent server/app crashes, **stop performing searches on every keystroke.**

### Current Problem
The app currently sends a full search request to the backend for every character typed. This results in:
- High network overhead.
- UI stuttering (lag) due to frequent state updates.
- Potential race conditions where older search results overwrite newer ones.
- Backend aggregation overhead.

### Recommended Implementation
1.  **Search on Submit/Click**: 
    - The user types their query.
    - Search is only triggered when the user presses the **"Search" icon** or the **"Enter/Search" key** on the keyboard.
2.  **Debounced Search (Optional Extra)**:
    - If real-time suggestions are required, use a debounce of at least **800ms**.
    - However, for the primary "Advanced Search" (which fetches users, reels, and hashtags), it is better to wait for an explicit action.

---

## 2. Search History Suggestions

The search bar should behave professionally by showing the user's previous searches before they start typing.

### API Integration
- **Endpoint**: `GET /client/advancedSearch/history?userId=...`
- **When to call**: Call this when the search bar is **focused** and is **empty**.
- **Display**: Show a list of up to 20 recent keywords.
- **Action**: When a user clicks a history item:
    1.  Set the search bar text to that item.
    2.  Immediately trigger the search.

### Clearing History
- **Endpoint**: `DELETE /client/advancedSearch/history?userId=...`
- **Usage**: Provide a "Clear All" button in the search history view.

---

## 3. Advanced Unified Search

Use the `advancedSearch` endpoint to get categorized results.

### API Integration
- **Endpoint**: `GET /client/advancedSearch/advanced?userId=...&keyword=...`
- **Response Structure**:
    ```json
    {
      "status": true,
      "data": {
        "users": [...],
        "reels": [...],
        "hashtags": [...]
      }
    }
    ```

### UI Implementation
- Use a **Tabbed Layout** for search results:
    - **Top/All**: Show a preview of each (e.g., top 3 users, top 6 reels, top 3 hashtags).
    - **Users**: A list of matching users.
    - **Reels**: A grid of video thumbnails.
    - **Hashtags**: A list of hashtags.

---

## 4. Fixing Reel Playback (Stability & Smoothness)

A common issue is the "infinite loading" or "playback crash" when clicking a reel from search results.

### Root Cause
When a user clicks a reel in the search grid, the app often initializes a new `VideoPlayer` without properly managing the previous state or without providing enough context (the list of other searched reels) for smooth scrolling. This causes the app to "keep loading" or play the wrong video.

### Fix Checklist:
1.  **Unique Keys**: Ensure each item in the Search Results list/grid has a **unique `Key`** (using the `reel._id`). This prevents Flutter from reusing states from other videos.
2.  **Pass Search Results**: When navigating from the Search Grid to the Full-Screen Reel Player:
    - Pass the **entire list of searched reels** to the player controller.
    - Pass the **starting index** of the reel that was clicked.
    - Use a `PreloadPageView.builder` to allow the user to swipe through the search results smoothly.
3.  **Lazy Initialization**: Do NOT initialize video players for all thumbnails in the search grid. Use static `videoImage` (thumbnails) for the grid view.
4.  **Proper Disposal**: Always call `dispose()` on the `VideoPlayerController` and `ChewieController` when leaving the search page or the player view.
5.  **Loading States**: Show a high-quality **Skeleton Loader** while the `advancedSearch` API is fetching data. This makes the app feel faster and more stable.

---

## 5. Visual Excellence (Professional Look)

- **Empty States**: If no results are found, show a clean illustration (e.g., "No results found for 'xyz'").
- **Clear Button**: Add an 'X' icon in the search bar to clear text instantly.
- **Focus Effects**: Highlight the search bar with a subtle glow or border color when focused.
- **Smooth Transitions**: Use micro-animations when switching between search history and search results.

---

## API Summary Table

| Feature | Endpoint | Method | Params |
| :--- | :--- | :--- | :--- |
| **Search** | `/client/advancedSearch/advanced` | `GET` | `userId`, `keyword` |
| **Get History** | `/client/advancedSearch/history` | `GET` | `userId` |
| **Clear History** | `/client/advancedSearch/history` | `DELETE` | `userId` |

> [!IMPORTANT]
> Always include the `secret_key` in the headers for all client requests.
