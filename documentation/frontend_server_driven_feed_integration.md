# Frontend Integration Guide: Server-Driven Feed Architecture

## Overview
The app has moved to a **Server-Driven Feed** architecture. The client no longer "injects" ads or recommendations locally. Instead, the backend returns a heterogeneous list of items in the exact sequence they should be rendered.

## 1. Unified Feed Schema
The `Fetch Reels` API response now returns a list of items, each identifiable by a `feedType` and a unique `id`.

### Model Definition (Dart/Flutter Example)
```dart
enum FeedType { 
  video, 
  ad_native_admob, 
  ad_internal, 
  profile_recommendation_list 
}

class FeedItem {
  final FeedType feedType;
  final String id;
  final dynamic data; // Contains specific fields based on feedType

  FeedItem({required this.feedType, required this.id, this.data});

  factory FeedItem.fromJson(Map<String, dynamic> json) {
    return FeedItem(
      feedType: _parseFeedType(json['feedType']),
      id: json['id'],
      data: json,
    );
  }
}
```

## 2. Generic FeedItemBuilder
The `ReelsController` (or equivalent feed manager) should transition to a generic builder that switches based on the `feedType`.

### Implementation Pattern
```dart
Widget buildFeedItem(FeedItem item) {
  switch (item.feedType) {
    case FeedType.video:
      return VideoReelWidget(video: item.data);
    case FeedType.ad_native_admob:
      return NativeAdWidget(adUnitId: item.data['adUnitId'], placeholderId: item.data['placeholderId']);
    case FeedType.ad_internal:
      return InternalAdWidget(ad: item.data);
    case FeedType.profile_recommendation_list:
      return ProfileRecommendationCarousel(profiles: item.data['profiles']);
    default:
      return const SizedBox.shrink();
  }
}
```

## 3. Dynamic Configuration (`config` object)
The response includes a `config` object. Use these parameters to tune frontend performance without app updates:

- `preloadDepth`: How many items ahead to initialize in the PageView/List.
- `autoPlayEnabled`: Global toggle for video autoplay.
- `viewTrackingThreshold`: Seconds a user must stay on an item before counting a "view".

### Global Config Handling
```dart
final response = await api.fetchReels();
final config = response['config'];

// Apply to player settings
videoPlayerController.setPreloadDepth(config['preloadDepth']);
videoPlayerController.setAutoPlay(config['autoPlayEnabled']);
```

## 4. Key Benefits & Best Practices
- **Flicker-Free Scrolling**: Use the `id` and `placeholderId` for your `Key` in Flutter to ensure smooth transitions and correct caching.
- **A/B Testing Ready**: The gap between ads and recommendation placements is now controlled entirely by the backend.
- **Instant Ad Switching**: Transitioning from AdMob to Internal Ads is handled by the backend mapping; the frontend just renders what it gets.

## 5. Definitive Field Mapping

To resolve "Skeleton" issues (missing titles, images, or usernames), use the following mapping for each `feedType`.

### `video` (Organic Reels & Live Streams)
| Field | UI Component | Description |
| :--- | :--- | :--- |
| `videoUrl` | Video Player | The primary source URL. Optimized for network speed. |
| `videoImage` | Thumbnail / Placeholder | Used while the video is loading. |
| `caption` | Title / Description | The text overlay for the reel. |
| `userName` | Creator Handle | e.g., `@john_doe`. |
| `name` | Display Name | e.g., `John Doe`. |
| `userImage` | Avatar Image | Creator's profile picture. |
| `isVerified` | Verified Badge | Boolean. Show blue tick if `true`. |
| `userId` | User ID | Required for Follow/Profile navigation. |
| `totalLikes` | Like Counter | Numerical value of total likes. |
| `totalComments` | Comment Counter | Numerical value of total comments. |
| `shareCount` | Share Counter | Total shares. |
| `viewCount` | View Counter | Total views. |
| `isLike` | Like Button State | Boolean. `true` if current user liked it. |
| `isFollowing` | Follow Button State | Boolean. `true` if current user follows creator. |

### `ad_native_admob` (AdMob Integration)
- `id`: Unique ad identifier.
- `feedType`: `ad_native_admob`.
- *Note*: Use the standard AdMob SDK to render based on the provided unit IDs in your dashboard.

### `profile_recommendation_list` (Carousels)
- `profiles`: A list of user objects (contains `userId`, `name`, `userName`, `userImage`).

---

## 6. Interaction Endpoints

Map UI actions to these specific backend routes to ensure consistency:

### Engagement Actions
- **Like / Dislike Toggle**
  - `POST /video/likeOrDislikeOfVideo?userId={USER_ID}&videoId={VIDEO_ID}`
  - Response includes `isLike` (bool). Use this to update the UI state optimistically.

- **Follow / Unfollow Toggle**
  - `POST /followerFollowing/followUnfollowUser?fromUserId={MY_ID}&toUserId={CREATOR_ID}`
  - Response includes `isFollow` (bool).

### Comments
- **Add Comment**
  - `POST /postOrvideoComment/commentOfPostOrVideo?userId={USER_ID}&videoId={VIDEO_ID}&type=video&commentText={TEXT}`
- **Get Comments**
  - `GET /postOrvideoComment/getpostOrvideoComments?videoId={VIDEO_ID}&type=video`

### Analytics
- **Log View (Crucial for Algorithm)**
  - `POST /video/logVideoView`
  - **Body (JSON)**:
    ```json
    {
      "userId": "...",
      "videoId": "...",
      "watchSeconds": 15,
      "isCompleted": true
    }
    ```

---

## 7. Model Structure (JSON Example)

```json
{
  "feedType": "video",
  "id": "65f1...",
  "caption": "Amazing Sunset! #nature",
  "videoUrl": "https://...",
  "videoImage": "https://...",
  "userName": "sunset_lover",
  "userImage": "https://...",
  "name": "Jane Doe",
  "isVerified": true,
  "totalLikes": 1250,
  "totalComments": 45,
  "isLike": false,
  "isFollowing": true
}
```

---

## 8. Integration Checklist

1. [ ] **Model Check**: Verify your `FeedItem` model uses `camelCase` (e.g., `videoUrl`, not `video_url`).
2. [ ] **Null Safety**: Always provide a fallback string (e.g., `" "`) for `caption` if null to avoid UI flickers.
3. [ ] **Lazy Loading**: Use the `videoImage` as a placeholder while the `VideoPlayer` initializes.
4. [ ] **Key Management**: Use the `id` field as the `ValueKey` in your list/page view to prevent widget state recycling bugs.

---

## 9. Troubleshooting "Skeleton" Issues

If you see a video playing but no text/username:
1. **Field Case**: Ensure you are reading `userName` (capital N) and `videoUrl` (capital U).
2. **Data Nesting**: The fields are at the **root** of the item object in the new architecture. Do not look inside a `video` or `data` sub-object.
3. **Verified Badge**: If `isVerified` is missing, default to `false`.

---

## Status: Definitive Schema Active
The backend is now emitting this schema. Frontend teams should update their `FeedModel` to match these exact field names.
