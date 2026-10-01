# Frontend Implementation Guide: Feedback & Experimental Banners

This guide outlines the implementation of two new UI components: the **Play Store Rating/Feedback Banner** and the **Experimental Feature Banner**.

## 1. Play Store Rating Banner (Exit Confirmation)

This banner should be shown when the user is on the **Home Screen** and presses the **Back Button** to exit the app. Instead of exiting immediately, show this high-quality overlay.

### Design Specifications
- **Type**: Premium Bottom Sheet or Center Dialog.
- **Aesthetics**: Glassmorphism effect, vibrant primary colors, and smooth entry/exit animations.
- **Content**:
    - **Title**: "Enjoying PamTok?"
    - **Sub-title**: "Your feedback helps us grow. Would you mind rating us on the Play Store?"
    - **Visual**: Use a 5-star rating graphic.
- **Actions**:
    - **Rate Now**: Redirects to `googlePlayLink` from the settings API.
    - **Later**: Closes the dialog and exits the app (standard back behavior).
    - **Feedback**: Opens a high-quality feedback form within the app and calls `POST /client/feedback`.

### Logical Flow
1. Intercept the hardware back button on the Home Screen.
2. Check if the dialog has been shown recently (optional, e.g., once per week).
3. Trigger the banner animation.
4. If "Rate Now" is clicked, open the URL. If "Later" is clicked, allow the app to exit.

---

## 2. Experimental Feature Banner (Chat Screen)

This banner is shown at the top of the Chat screen to inform users about experimental features. It must be "lighter" and non-intrusive.

### Design Specifications
- **Placement**: Sticky at the top of the chat list or inside the individual chat box (just below the header).
- **Style**: Lightweight, semi-transparent background (e.g., `#E3F2FD` in Light Mode, `#1A237E` in Dark Mode).
- **Content**:
    - **LHS**: 🧪 (Experimental Icon)
    - **Text**: "This feature is in experimental. Send us feedback to help us improve!"
    - **RHS**: ✕ (Close Button)
- **Aesthetics**: Subtle border-radius (8px), small font size, and a "slide down" entrance animation.

### Functionality
- **Cancellable**: clicking the close button hides the banner.
- **Persistence**: Store the "closed" state in local storage so it doesn't reappear until the next session or update.
- **Feedback Action**: Opens a lightweight feedback layout and calls `POST /client/feedback`.
- **Feedback Link**: Make "Send us feedback" a clickable link that opens the feedback dialog.

## API Integration
The following fields are now available in the `GET /setting` response:
- `googlePlayLink`: The URL for the Play Store.
- `isExperimentalBannerActive`: Boolean flag to show/hide the chat banner globally.

### Submit Feedback
- **Endpoint**: `POST /client/feedback`
- **Auth**: Required (`checkAccess` middleware).
- **Body**:
```json
{
  "rating": 5,
  "feedback": "This feature is amazing!",
  "image": ""
}
```

---

> [!TIP]
> Use smooth micro-animations for the banner entrance. For the Play Store dialog, a slight "pulse" on the "Rate Now" button increases conversion!
