# AdSense 2.0: Frontend Integration Guide

This document outlines how to integrate the **AdSense 2.0** advertising system into the Shortie app.

---

## 1. Ad Campaign Management (Advertiser Side)

### A. Reach Estimation
Before creating an ad, users can see how many people they might reach.
- **Endpoint**: `GET /client/ad/reach-estimation`
- **Query Params**: `targetCountries` (Comma-separated list, e.g., `Tanzania, Kenya`)
- **Response**:
```json
{
  "status": true,
  "targetCountries": ["Tanzania", "Kenya"],
  "potentialUserBase": 1500,
  "estimatedWeeklyReach": 450
}
```

### B. Create Ad Campaign
Only **Verified Users** can create ads.
- **Endpoint**: `POST /client/ad/create`
- **Body**:
```json
{
  "userId": "67a5...",
  "type": "video", // or "post"
  "contentId": "...",
  "targetCountries": ["Tanzania"],
  "totalBudgetViews": 5000,
  "ctaLabel": "Shop Now",
  "ctaLink": "https://example.com"
}
```
> [!IMPORTANT]
> **Wallet Deduction**: Upon creation, **10 coins per 1,000 views** are automatically deducted from the user's wallet.
> **Verification**: New campaigns are created with a `pending` status. They will **NOT** be delivered until an admin approves them.

### C. My Campaigns List
To show the user their own campaigns (Advertiser Dashboard).
- **Endpoint**: `GET /client/ad/my-campaigns?userId=...`
- **Response**: Returns a list of campaigns with their current `status` (pending, active, completed, paused).

---

## 2. Displaying Ads in the Feed (Viewer Side)

### Identifying an Ad
When calling `getAllVideos` or `getAllPosts`, some items in the list will be ads. You can identify them using these flags:
- `isAd`: `true`
- `isAdSense`: `true`

### Rendering the Ad UI
Ads look exactly like normal reels but include a **Call to Action (CTA)** button.
- **CTA Label**: Use the `item.ctaLabel` field (e.g., "Visit Website").
- **Action**: On button click, open the `item.ctaLink` in a browser or webview.

---

## 3. Ad Tracking & Analytics

### Metrics Reporting
To ensure the advertiser's budget is correctly consumed, you **MUST** report the view when the user watches the ad.
- **Video**: Call `/client/video/logVideoView` as usual.
- **Post**: Call `/client/post/logPostView`.
The backend automatically detects if the `videoId`/`postId` belongs to an active campaign and increments the `deliveredViews`.

### Advertiser Analytics
Advertisers can track their ad performance in real-time.
- **Endpoint**: `GET /client/ad/analytics?campaignId=...`
- **Response**:
```json
{
  "status": true,
  "campaign": {
    "status": "active", // pending, active, completed, paused
    "deliveredViews": 1250,
    "totalBudgetViews": 5000,
    "performancePercentage": "25.00",
    "ctaLabel": "Shop Now",
    "ctaLink": "...",
    "targetCountries": ["Tanzania"]
  }
}
```

---

## 4. Admin Management (Internal Use)

These endpoints are for the Admin Panel to review and verify ads.

- **Get Pending Ads**: `GET /admin/ad/pending`
- **Update Ad Status**: `PATCH /admin/ad/update-status`
    - **Body**: `{ "campaignId": "...", "status": "active" }` (or "paused", "completed")

---

## 5. Algorithmic Logic (FYI)
- **Randomized Frequency**: Ads are injected every **5 to 10** organic items randomly.
- **Verified Only**: Only ads with `status: "active"` and `isBanned: false` are injected into the feed.
- **Auto-Expiration**: Once `deliveredViews >= totalBudgetViews`, the ad will automatically stop appearing in feeds.
