# Frontend Integration Guide - Reel Prefetching & Adaptive Quality

Complete guide for frontend developers to implement smooth reel playback with adaptive video quality.

---

## Table of Contents
1. [Quick Start](#quick-start)
2. [API Overview](#api-overview)
3. [Network Speed Detection](#network-speed-detection)
4. [Data Saver Mode](#data-saver-mode)
5. [Prefetching Strategy](#prefetching-strategy)
6. [Video Quality Selection](#video-quality-selection)
7. [Implementation Checklist](#implementation-checklist)

---

## Quick Start

### What You Need to Implement

1. **Detect network speed** → Pass as `networkSpeed` parameter
2. **Check data saver setting** → Pass as `dataSaver` parameter
3. **Fetch 30 videos initially** → Display first, buffer next 2-3
4. **Trigger prefetch early** → When user reaches video 25 of 30
5. **Manage memory** → Keep only current video ± 3 positions

### Basic API Call

```http
GET /getAllVideos?userId=USER_ID&networkSpeed=high&dataSaver=false&start=1&limit=30
```

---

## API Overview

### Endpoint
```
GET /getAllVideos
```

### Required Parameters

| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `userId` | String | Logged-in user's ID | `60d21b4667d0d8992e610c85` |

### Optional Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `start` | Integer | `1` | Page number for pagination |
| `limit` | Integer | `30` | Videos per request (recommend 30) |
| `networkSpeed` | String | `medium` | `high`, `medium`, or `low` |
| `dataSaver` | Boolean | `false` | Enable 240p data saver mode |

### Response Structure

```json
{
  "status": true,
  "message": "Retrieve the videos uploaded by users.",
  "data": [
    {
      "_id": "65a1234567890abcdef12345",
      "caption": "Amazing reel! 🔥",
      "videoUrl": "storage/720p_1707385200.mp4",      // Auto-selected quality
      "videoUrl720p": "storage/720p_1707385200.mp4",  // 720p (may be null for old videos)
      "videoUrlMedium": "storage/360p_1707385200.mp4", // 360p
      "videoUrlLow": "storage/240p_1707385200.mp4",   // 240p
      "videoImage": "storage/thumb_1707385200.jpg",
      "userName": "johndoe",
      "name": "John Doe",
      "userImage": "storage/user_avatar.jpg",
      "isVerified": true,
      "totalLikes": 150,
      "totalComments": 45,
      "viewCount": 1250,
      "isLike": false,
      "shareLink": "https://links.pamtok.com/v/65a1234567890abcdef12345",
      "songTitle": "Summer Vibes",
      "singerName": "DJ Cool",
      "hashTag": ["summer", "vibes"],
      "time": "2 hours ago"
    }
    // ... 29 more videos
  ],
  "pagination": {
    "hasMore": true,        // More videos available?
    "nextStart": 2,         // Next page number
    "totalAvailable": 1500, // Total videos in current pool
    "currentLimit": 30      // Limit used for this request
  }
}
```

**Key Response Fields:**
- `videoUrl`: **Use this** - Already optimized based on your `networkSpeed` parameter
- `videoUrl720p`, `videoUrlMedium`, `videoUrlLow`: Available for client-side quality switching
- `pagination.hasMore`: Check this before fetching more videos
- `pagination.nextStart`: Use this for the next API call

---

## Network Speed Detection

### How to Determine Network Speed

**Option 1: Connection Type Based (Simple)**
```
WiFi → networkSpeed = 'high'
Mobile Data → networkSpeed = 'medium'
No Connection → networkSpeed = 'low'
```

**Option 2: Actual Speed Test (Advanced)**
- Download a small test file (e.g., 100KB)
- Measure download speed in Mbps:
  - `> 5 Mbps` → `high`
  - `2-5 Mbps` → `medium`
  - `< 2 Mbps` → `low`

**Recommendation:** Start with connection type, add speed testing if needed.

### Quality Selection Logic

The backend automatically selects the best quality based on your `networkSpeed` parameter:

| Your Parameter | Backend Returns | Resolution | Use Case |
|---------------|-----------------|------------|-----------|
| `networkSpeed=high` | 720p video URL | 1280x720 | WiFi, fast networks |
| `networkSpeed=medium` | 480p video URL | 854x480 | Mobile data (default) |
| `networkSpeed=low` | 360p video URL | 640x360 | Slow connections |
| `dataSaver=true` | 240p video URL | 426x240 | Data saving mode |

**Important:** `dataSaver=true` **always** returns 240p, regardless of `networkSpeed`.

### Fallback Behavior

If a quality is not available (e.g., old videos without 720p), the backend automatically falls back:
- 720p requested → Falls back to 480p → 360p → 240p
- 480p requested → Falls back to 360p → 720p → 240p
- 360p requested → Falls back to 240p → 480p → 720p

**You don't need to handle fallback logic** - the backend does it automatically.

---

## Data Saver Mode

### User Settings

Allow users to enable/disable data saver mode in your app settings:

**When Enabled:**
- **Always** pass `dataSaver=true` to API
- Backend will return only 240p videos
- Saves ~80% bandwidth compared to 720p

**Implementation:**
1. Store user preference in local storage (SharedPreferences, UserDefaults, etc.)
2. Read setting before each API call
3. Pass as `dataSaver` parameter

**Example:**
```
// User has data saver ON
GET /getAllVideos?userId=123&dataSaver=true&start=1&limit=30
// → Backend returns 240p for all videos

// User has data saver OFF
GET /getAllVideos?userId=123&dataSaver=false&networkSpeed=high&start=1&limit=30
// → Backend returns 720p for videos
```

---

## Prefetching Strategy

### Why Prefetch?

Without prefetching:
- User swipes → Video starts loading → 2-3 second delay → Bad UX

With prefetching:
- Videos already buffered → User swipes → Instant playback → Great UX

### Implementation Steps

**1. Initial Load**
```
1. Call API with start=1, limit=30
2. Get 30 videos
3. Display video at index 0
4. Start buffering videos at index 1, 2, 3 in background
```

**2. Prefetch Trigger**
```
When user reaches video 25 of 30:
  → Call API with start=2, limit=30
  → Add 30 more videos to your list
  → Continue buffering ahead
```

**3. Continuous Buffering**
```
Always keep 3-5 videos buffered ahead of current position:
  Current video = index 10
  → Buffer videos 11, 12, 13 in background
```

### Prefetch Logic Pseudocode

```
currentVideoIndex = 0
videos = []
currentPage = 1
isLoadingMore = false

onVideoChanged(newIndex):
  currentVideoIndex = newIndex
  
  // Prefetch trigger: 5 videos before end
  if (currentVideoIndex >= videos.length - 5 AND !isLoadingMore):
    fetchMoreVideos()
  
  // Buffer upcoming videos
  bufferVideos(newIndex + 1, newIndex + 3)

fetchMoreVideos():
  isLoadingMore = true
  response = await API.getAllVideos(start=currentPage, limit=30)
  videos.addAll(response.data)
  if (response.pagination.hasMore):
    currentPage = response.pagination.nextStart
  isLoadingMore = false
```

### Memory Management

**Problem:** Keeping 50+ video players in memory causes crashes

**Solution:** Keep only nearby video players

```
Current video index = 20

Keep players for: 17, 18, 19, [20], 21, 22, 23
Dispose players for: 0-16, 24+

Rule: Keep only current index ± 3 positions
```

---

## Video Quality Selection

### Backend Auto-Selection (Recommended)

**How it works:**
1. You pass `networkSpeed` parameter
2. Backend selects appropriate quality
3. `videoUrl` field contains the selected URL
4. You play `videoUrl` directly

**Example:**
```
Request: networkSpeed=high
Response: videoUrl = "storage/720p_1707385200.mp4"

Request: networkSpeed=low
Response: videoUrl = "storage/360p_1707385200.mp4"
```

### Client-Side Switching (Optional)

If you want to let users manually change quality:

**Available URLs in Response:**
- `videoUrl720p` → 720p version (may be null)
- `videoUrl` → 480p version (from backend selection)
- `videoUrlMedium` → 360p version
- `videoUrlLow` → 240p version

**Implementation:**
1. Show quality selector button in video player
2. Display available qualities (check if URL is not null)
3. Switch video source when user selects quality
4. Continue playback from current position

**Example Quality Menu:**
```
✓ 720p (HD)         [if videoUrl720p exists]
  480p (Standard)
  360p (Medium)
  240p (Data Saver)
```

---

## Implementation Checklist

### Initial Setup
- [ ] Add `userId` parameter to API calls
- [ ] Implement network speed detection
- [ ] Add data saver toggle in settings
- [ ] Store data saver preference locally

### API Integration
- [ ] Call `/getAllVideos` with required parameters
- [ ] Parse response and extract video list
- [ ] Handle `pagination` metadata correctly
- [ ] Use `videoUrl` field for video playback

### Prefetching
- [ ] Fetch 30 videos on initial load
- [ ] Trigger prefetch at video 25 of 30
- [ ] Use `pagination.nextStart` for next API call
- [ ] Stop fetching when `pagination.hasMore = false`

### Video Buffering
- [ ] Initialize first video player immediately
- [ ] Buffer next 2-3 videos in background
- [ ] Continue buffering as user scrolls
- [ ] Dispose video players >3 positions away

### Quality Management
- [ ] Pass `networkSpeed` based on connection type
- [ ] Pass `dataSaver` from user settings
- [ ] Play video from `videoUrl` field
- [ ] (Optional) Implement manual quality switching

### Testing
- [ ] Test on WiFi (should get 720p)
- [ ] Test on mobile data (should get 480p)
- [ ] Test with data saver ON (should get 240p)
- [ ] Test prefetching (no loading delays)
- [ ] Test with poor network (verify fallback)
- [ ] Monitor memory usage with 50+ videos

---

## Example Request Flows

### Scenario 1: User on WiFi with Data Saver OFF

```http
GET /getAllVideos?userId=123&networkSpeed=high&dataSaver=false&start=1&limit=30
```

**Response:**
- `videoUrl` = 720p URL (high quality for WiFi)
- User gets best quality video

---

### Scenario 2: User on Mobile Data

```http
GET /getAllVideos?userId=123&networkSpeed=medium&dataSaver=false&start=1&limit=30
```

**Response:**
- `videoUrl` = 480p URL (balanced for mobile)
- Good quality without excessive data usage

---

### Scenario 3: User Enables Data Saver

```http
GET /getAllVideos?userId=123&networkSpeed=high&dataSaver=true&start=1&limit=30
```

**Response:**
- `videoUrl` = 240p URL (overrides networkSpeed)
- Saves ~80% bandwidth

---

### Scenario 4: Prefetching More Videos

```http
// User scrolled to video 25, need more videos
GET /getAllVideos?userId=123&networkSpeed=high&start=2&limit=30
```

**Response:**
- Next 30 videos (videos 31-60)
- `pagination.hasMore = true`
- `pagination.nextStart = 3`

---

## Performance Targets

### Loading Speed
- **Initial load:** < 2 seconds
- **Video transition:** < 100ms (instant with buffering)
- **Prefetch:** Background, invisible to user

### Memory Usage
- **Target:** < 200MB for 30+ videos
- **Method:** Dispose distant video players

### Bandwidth Savings
- **720p:** ~3MB per video
- **480p:** ~1.5MB per video
- **360p:** ~800KB per video
- **240p:** ~500KB per video

**Data Saver Impact:** 720p → 240p saves ~83% bandwidth

---

## Troubleshooting

### Videos Still Loading?
**Check:**
1. Are you prefetching at video 25 of 30?
2. Are you buffering 2-3 videos ahead?
3. Is your video player configured to prebuffer?

### Quality Not Changing?
**Check:**
1. Are you passing `networkSpeed` parameter correctly?
2. Is `dataSaver` parameter being sent?
3. Are you using the `videoUrl` field from response?

### Running Out of Videos?
**Check:**
1. Is `pagination.hasMore` being checked?
2. Are you using `pagination.nextStart` for next call?
3. Backend cycles through 1500 videos max

### Memory Issues?
**Fix:**
1. Dispose video players >3 positions away
2. Don't keep all video players in memory
3. Only buffer 3-5 videos ahead, not all

---

## Summary

**Backend Does:**
✅ Generates 4 resolutions for every video (720p, 480p, 360p, 240p)
✅ Selects appropriate quality based on your `networkSpeed` parameter
✅ Handles fallback if quality not available
✅ Returns 30 videos per request with pagination metadata

**Frontend Should:**
✅ Detect network speed and pass as parameter
✅ Check user's data saver preference
✅ Fetch 30 videos initially
✅ Prefetch when user reaches video 25
✅ Buffer 2-3 videos ahead
✅ Manage memory by disposing distant players
✅ Use `videoUrl` field for playback

**Result:** Smooth, instant video playback with zero loading delays! 🚀
