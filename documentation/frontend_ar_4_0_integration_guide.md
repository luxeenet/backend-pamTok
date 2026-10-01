# Frontend Integration Guide: AR Logarithm 4.0

The Reels Feed Algorithm has been upgraded to **AR Logarithm 4.0**. While the API endpoint remains the same (`/getAllVideos`), there are new optional parameters and fields that the frontend should implement to provide the best user experience.

## 1. Manual Refresh Signal (CRITICAL)

To solve the issue where users see the same content after a refresh, the frontend **MUST** now send the `isRefresh` parameter when the user performs a manual pull-to-refresh action.

- **Action**: Pull-to-refresh
- **Parameter**: `isRefresh=true`
- **Effect**: Triggers a "Fresh Entropy" shuffle and applies a -50,000,000 penalty to any reels the user has already seen in the current session.

```http
GET /client/video/getAllVideos?userId=USER_ID&start=1&limit=30&isRefresh=true
```

## 2. Stable Infinity Scroll (Automatic)

You do not need to change anything for pagination. The backend now uses **Deterministic Jitter**.
- When you request `start=1`, the backend calculates a stable order.
- When you request `start=31`, `start=61`, etc., the order remains consistent because the random elements are now tied to the Video IDs.
- **Requirement**: Always pass the same `userId` throughout the scroll session.

## 3. Handling "Recovery" Content (Optional)

When the pool of new reels is exhausted, the backend will now return "Recovery" reels (content seen in the last 7 days but not the last 24 hours). 

- **New Field**: `isRecovery: true` (Boolean)
- **Suggested UI**: You can optionally show a small toast or label saying "You're all caught up! Re-watching some favorites." when this field is present.

## 4. Engagement Data (Reminder)

Ensure you are accurately calling the `logVideoView` and `logVideoReach` endpoints. The AR 4.0 algorithm relies heavily on **Conversion Rates** (Likes/Views). If views are not logged correctly, high-quality content will not receive its proper boost.

- **Log View**: `POST /client/video/logVideoView` (Call when video starts)
- **Log Reach**: `POST /client/video/logVideoReach` (Call when video enters viewport)
