# Frontend Comment Styling & Interaction Guide (PamTok)

This guide provides instructions for the frontend team to implement the visual and interactive improvements for comments as requested.

## 1. Visual Improvements (Decorations & Visibility)

### Font Size
Increase the comment text font size to make it more readable.
- **Recommended Size**: `15px` to `16px`.
- **CSS Example**:
```css
.comment-text {
  font-size: 15px;
  line-height: 1.4;
  color: #FFFFFF; /* Standard white for readability */
}
```
- **Flutter Example**:
```dart
Text(
  commentText,
  style: TextStyle(fontSize: 15.0, color: Colors.white),
)
```

### Decorations
Use subtle shadows or background tints for the comment container to make it pop.
- **Flutter Example**:
```dart
Container(
  padding: EdgeInsets.all(10),
  decoration: BoxDecoration(
    color: Colors.white.withOpacity(0.05),
    borderRadius: BorderRadius.circular(12),
  ),
  child: ...
)
```

## 2. Mentions & Hashtags (Colors & Tap Interactions)

The backend now returns `mentions` (user IDs) and `hashtags` (hashtag IDs). However, for UI highlighting, you should use regex in the UI to identify and style these elements.

### Recommended Colors
- **Mentions (@username)**: Vibrant Blue (e.g., `#3498db`) or Purple (`#9b59b6`).
- **Hashtags (#tag)**: Cyan (`#00f2ea`) or Gold (`#f1c40f`).

### Interaction Logic

#### Mentions
When a user taps an `@username`:
1.  **Action**: Open the User Profile Dialog.
2.  **Implementation**: Use a `Recognizers` in Flutter or `Linkify` in React to catch the tap.
3.  **Data**: You can either find the user in the `mentions` array returned by the API or call a search/profile API using the username.

#### Hashtags
When a user taps a `#hashtag`:
1.  **Action**: Navigate to the Hashtag Feed or Trending Feed for that tag.
2.  **Implementation**: Similar to mentions.
3.  **Benefit**: This helps surface "popular and trending" content as the backend is now tracking these usages.

### Flutter Implementation Example (using `RichText`)
```dart
RichText(
  text: TextSpan(
    children: [
      TextSpan(
        text: "@user123",
        style: TextStyle(color: Colors.blueAccent, fontWeight: FontWeight.bold),
        recognizer: TapGestureRecognizer()..onTap = () {
          showUserProfile("user123");
        },
      ),
      TextSpan(text: " logic is better now "),
      TextSpan(
        text: "#trending",
        style: TextStyle(color: Colors.cyanAccent),
        recognizer: TapGestureRecognizer()..onTap = () {
          navigateToHashtag("trending");
        },
      ),
    ],
  ),
)
```

## 3. Real-Time Sync
The backend emits `comment:new` via Socket.io. Ensure the `hashtags` and `mentions` fields are handled when receiving real-time updates to maintain consistency.
