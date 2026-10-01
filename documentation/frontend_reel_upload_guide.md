# Frontend Integration Guide: Image Reel Upload

This guide details the requirements for uploading Image Reels (carousels) to the backend.

---

## 1. API Endpoint
**POST** `/video/uploadvideo?userId=USER_ID`

- **Content-Type**: `multipart/form-data`

---

## 2. Request Parameters (Form Fields)

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `type` | String | **Yes** | Set to `image_carousel` for image reels. |
| `caption` | String | No | Caption/description of the reel. |
| `videoTime` | Number | No | Duration in seconds (defaults to 15 for images if not provided). |
| `songId` | String | No | Valid Mongo ID of a library song (if used). |
| `isAd` | Boolean | No | Set to `true` if this is a sponsored ad. |
| `isReelBattle` | Boolean | No | Set to `true` if starting/joining a battle. |
| `originalVideoId`| String | No | If reusing audio from another reel, pass its ID here. |

---

## 3. File Fields (Multipart)

| Field Name | Description |
| :--- | :--- |
| `images` | **(Recommended)** Send all image files in this field (Array). Max 10. |
| `videoUrl` | **(Optional Audio)** If creating an Image Reel with original sound (recording), send the audio/video file here. |

### Note on `videoUrl` vs `images`:
- If you send files in the `images` field, the backend will treat them as the carousel items.
- If you send a file in `videoUrl` while `type` is `image_carousel`, the backend will treat it as the **audio source** for the images.
- If you send multiple files in `videoUrl` and **NO** files in `images`, the backend will use the files in `videoUrl` as images.

---

## 4. Implementation Example (Flutter/Dart)

```dart
var request = http.MultipartRequest('POST', Uri.parse('$baseUrl/video/uploadvideo?userId=$userId'));

// Basic Info
request.fields['type'] = 'image_carousel';
request.fields['caption'] = 'My stunning image reel! #photography';
request.fields['videoTime'] = '15';

// Add Images
for (var imagePath in imagePaths) {
  request.files.add(await http.MultipartFile.fromPath('images', imagePath));
}

// Add Original Audio (optional)
if (audioPath != null) {
  request.files.add(await http.MultipartFile.fromPath('videoUrl', audioPath));
}

var response = await request.send();
```

---

## 5. Success Response
The backend returns a success response **immediately** after creating the record. Processing (optimization and moderation) happens in the background.

```json
{
  "status": true,
  "message": "Video has been uploaded. Processing in background.",
  "data": {
    "_id": "64...",
    "type": "image_carousel",
    "videoImage": "storage/male.png",
    "shareLink": "https://links.pamtok.com/v/64..."
  }
}
```

---

## 6. Common Issues & Fixes
- **Error: "Invalid details"**: Ensure you are sending `type: image_carousel`. If it's a video reel, you **must** send `videoTime`.
- **Error: "Invalid songId"**: Ensure `songId` is either a valid 24-character Mongo ID or omit the field entirely. Do not send an empty string `""`.
- **Images not appearing**: Ensure you are using the field name `images` (plural) for the image files.
