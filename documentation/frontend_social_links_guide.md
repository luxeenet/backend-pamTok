# Frontend Integration Guide: Social Links & Bio

This guide explains how to implement the new social media links and bio visibility features in the Shortie app.

## 1. Updating Profile

To update social links and bio, use the existing profile update API.

**Endpoint:** `PUT /user/update?userId={userId}`

**Body Parameters:**

| Field | Type | Description |
| :--- | :--- | :--- |
| `bio` | `String` | User's biography. |
| `socialLinks` | `Object` or `JSON String` | An object containing links for various platforms. |

### Example Request Body (JSON):

```json
{
  "bio": "I love creating short videos and sharing my life!",
  "socialLinks": {
    "whatsapp": "+1234567890",
    "website": "https://mywebsite.com",
    "youtube": "https://youtube.com/c/mychannel",
    "instagram": "https://instagram.com/myusername",
    "tiktok": "https://tiktok.com/@myusername",
    "facebook": "https://facebook.com/myprofile",
    "twitter": "https://twitter.com/myusername",
    "linkedin": "https://linkedin.com/in/myprofile",
    "snapchat": "https://snapchat.com/add/myusername",
    "pinterest": "https://pinterest.com/myusername",
    "reddit": "https://reddit.com/u/myusername",
    "telegram": "https://t.me/myusername",
    "discord": "https://discord.gg/myinvite",
    "twitch": "https://twitch.tv/myusername",
    "spotify": "https://open.spotify.com/user/myusername",
    "appleMusic": "https://music.apple.com/profile/myusername",
    "soundCloud": "https://soundcloud.com/myusername",
    "behance": "https://behance.net/myusername",
    "dribbble": "https://dribbble.com/myusername",
    "github": "https://github.com/myusername",
    "medium": "https://medium.com/@myusername",
    "threads": "https://threads.net/@myusername",
    "patreon": "https://patreon.com/myusername",
    "buyMeACoffee": "https://buymeacoffee.com/myusername",
    "onlyFans": "https://onlyfans.com/myusername"
  }
}
```

## 2. Displaying Links in Public Profile

When fetching a user's profile via `getUserProfile`, the response now includes `bio` and `socialLinks`.

**Endpoint:** `GET /user/getUserProfile?toUserId={toUserId}&userId={viewerUserId}`

**Response Structure:**

```json
{
  "status": true,
  "userProfileData": {
    "user": {
      "name": "...",
      "userName": "...",
      "bio": "...",
      "socialLinks": {
        "whatsapp": "...",
        "website": "...",
        ...
      },
      ...
    },
    ...
  }
}
```

### UI Implementation Recommendations:

1.  **Conditional Rendering**: Only display an icon for a platform if the corresponding link in `socialLinks` is not empty.
2.  **Clickable Icons**: Each icon should be wrapped in a clickable element that opens the link in the device's browser or corresponding app (using deep links).
3.  **WhatsApp Special Case**: If `whatsapp` is provided as a number, use the `wa.me` link format: `https://wa.me/{number}`.
4.  **Premium Aesthetics**:
    *   Use high-quality SVG icons for each platform.
    *   Arrange icons in a horizontal scrollable row or a neat grid below the bio.
    *   Apply subtle hover/tap effects to the icons.

## 3. Supported Platforms List

The backend supports the following 25 keys in the `socialLinks` object:
1. `whatsapp`
2. `website`
3. `youtube`
4. `instagram`
5. `tiktok`
6. `facebook`
7. `twitter`
8. `linkedin`
9. `snapchat`
10. `pinterest`
11. `reddit`
12. `telegram`
13. `discord`
14. `twitch`
15. `spotify`
16. `appleMusic`
17. `soundCloud`
18. `behance`
19. `dribbble`
20. `github`
21. `medium`
22. `threads`
23. `patreon`
24. `buyMeACoffee`
25. `onlyFans`
