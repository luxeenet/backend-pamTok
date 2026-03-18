# Advanced Analytics Dashboard: Frontend Integration Guide

This document provides complete documentation for implementing the Advanced Analytics Dashboard on the mobile application or web frontend. 

---

## 🎨 Design Vision: "The Premium Creator Studio"
To achieve the "visual amazing" look, follow these design principles:
- **Gradients**: Use accented gradients for line charts (e.g., Deep Purple to Neon Cyan).
- **Glassmorphism**: Use semi-transparent backgrounds with a backdrop blur of 10px-15px for stats cards.
- **Micro-interactions**: Animate graph lines on entry and show precise values on hover/touch.
- **Typography**: Use a clean sans-serif font (e.g., Inter or Outfit) with bold weights for key metrics.

---

## 📡 API Reference

### 1. Dashboard Overview
**Endpoint**: `GET /client/analytics/overview`
**Params**: `userId` (String)

Returns high-level metric cards.
```json
{
  "status": true,
  "data": {
    "totalViews": 45200,
    "totalReach": 125000,
    "totalFollowers": 8900,
    "totalEngagement": 12400,
    "totalLikes": 10200,
    "totalComments": 2200,
    "accountGrowth": 8900
  }
}
```
**UI Suggestion**: Display these in a 2x2 grid of "Glass" cards with vibrant icons.

### 2. Performance Trends (The Graphs)
**Endpoint**: `GET /client/analytics/performance`
**Params**: `userId` (String), `type` (weekly | monthly)

Returns time-series data for multi-axis graphs.
```json
{
  "status": true,
  "data": {
    "views": [{ "date": "2024-02-01", "count": 1200 }, ...],
    "reach": [{ "date": "2024-02-01", "count": 3500 }, ...],
    "profileViews": [{ "date": "2024-02-01", "count": 45 }, ...],
    "followers": [{ "date": "2024-02-01", "count": 12 }, ...]
  }
}
```
**Graph Strategy**: 
- Use a **Line Chart** with area filling (opacity 0.2).
- X-Axis: Dates.
- Y-Axis: Counts.
- Allow users to toggle between "Views" and "Reach" on the same graph to see conversion trends.

### 3. Geographical Audience
**Endpoint**: `GET /client/analytics/geography`
**Params**: `userId` (String)

Returns the distribution of the creator's audience.
```json
{
  "status": true,
  "data": [
    { "country": "USA", "count": 4500 },
    { "country": "India", "count": 3200 },
    { "country": "Brazil", "count": 1500 }
  ]
}
```
**UI Suggestion**: Use a **Horizontal Bar Chart** or a **Donut Chart** with custom colors for each slice.

### 4. Top Performing Content
**Endpoint**: `GET /client/analytics/content`
**Params**: `userId` (String)

Returns the top 5 reels with advanced conversion metrics.
```json
{
  "status": true,
  "data": {
    "videos": [
      {
        "caption": "My Awesome Reel",
        "videoImage": "url_to_thumb",
        "viewCount": 5000,
        "reach": 12000,
        "conversionRate": "41.67"
      }
    ]
  }
}
```
**UI Suggestion**: Use a list of cards showing a thumbnail on the left and a "Conversion Bar" underneath the views.

---

## 🔄 Real-time Data Collection (CRITICAL)

To ensure the analytics are accurate, the frontend **MUST** call the reach logger.

### Log Video Reach (Impression)
**Endpoint**: `POST /client/video/logVideoReach`
**Body**:
```json
{
  "userId": "Current_Logged_In_User_ID",
  "videoId": "ID_Of_The_Reel_Being_Displayed"
}
```
**When to call**: Call this immediately when a reel becomes "active" or visible in the feed. The backend handles deduplication (24-hour window) automatically.

---

## 📈 Tool Recommendations
- **Flutter**: Use `fl_chart` for highly customizable neon-style graphs.
- **React Native**: Use `react-native-gifted-charts` or `victory-native`.
- **Web**: Use `Chart.js` with `canvas-confetti` for "New Record" celebrations.
