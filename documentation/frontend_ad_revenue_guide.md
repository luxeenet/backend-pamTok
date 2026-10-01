# Frontend Integration Guide: Ad Revenue System

This guide explains how to integrate the new **Ad Revenue** system into the Shortie app. Ad revenue is now separate from the general coin system to provide better tracking of advertising earnings.

---

## 1. User Profile & Wallet
Users now have a dedicated `adRevenue` field in their profile data.

### Data Model Changes
The `GET /client/user/getProfile` and `GET /client/user/getMyProfile` responses now include:
- `adRevenue`: (Number) The total revenue earned from ad views shown on the user's content.

**Example Response Snippet:**
```json
{
  "status": true,
  "user": {
    "_id": "67a5...",
    "name": "Jane Doe",
    "coin": 1500,        // Regular coins (purchased or gifted)
    "adRevenue": 12.50,  // New: Separate balance for ad earnings
    ...
  }
}
```

---

## 2. Ad Creation (Advertisers)
When creating an ad campaign via `POST /client/ad/create`, the logic for advertisers remains similar, but the cost per view is now dynamically fetched from the backend settings.

### Reach Estimation & Budgeting
The cost deduction still happens in **coins**.
- **Endpoint**: `POST /client/ad/create`
- **Wallet Requirement**: The advertiser must have enough **coins** in their wallet.
- **Cost**: The cost is calculated based on `adCostPer1000Views` (default is 10 coins per 1,000 views).

---

## 3. Revenue Tracking (Creators)
Creators automatically earn revenue when ads are shown. This happens transparently through existing view logging endpoints.

### Automatic Accumulation
When the app calls the following endpoints for ad-tagged content (`isAd: true`):
- `POST /client/video/logVideoView`
- `POST /client/post/logPostView`

The backend increments the `adRevenue` field for the content creator. 

### UI Recommendations
- **Wallet Screen**: Show `adRevenue` prominently as "Ad Earnings" or "Revenue" next to the "Coins" balance.
- **Wallet History**: Differentiate between "Gift Received" (increments `coin`/`receivedCoin`) and "Ad Revenue" (increments `adRevenue`).

---

> [!TIP]
> Use a different icon or currency symbol for **Ad Revenue** (e.g., a green dollar sign 💵) to distinguish it from **Coins** (e.g., a gold coin icon 🪙) to enhance visual clarity for the user.
