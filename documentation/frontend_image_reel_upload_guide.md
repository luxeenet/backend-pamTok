# Frontend Guide: Image Reel (Carousel) Upload

To upload an image reel (carousel) correctly and ensure it appears as a single item with multiple images, follow these integration rules.

## Endpoint
`POST /uploadvideo?userId=[USER_ID]`

## Content-Type
`multipart/form-data`

## Multipart Fields

| Field Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `images` | `File[]` | Yes | **Array of images.** Use this field for all images in the carousel. |
| `type` | `String` | Yes | Set this to `image_carousel`. |
| `caption` | `String` | No | Caption for the reel. Supports #hashtags and @mentions. |
| `videoTime` | `Number` | No | Duration of the carousel (defaults to 15s). |
| `hashTagId` | `String` | No | Comma-separated list of Hashtag IDs (optional if using caption). |
| `isAd` | `Boolean` | No | Set to `true` if this is a sponsored ad reel. |
| `originalVideoId` | `String` | No | If reusing audio from another reel, pass its ID here. |

> [!IMPORTANT]
> **DO NOT** send separate requests for each image. All images must be included in a single POST request using the `images` field as an array.

## Audio Attribution (Sound Reuse)
When a user creates an image reel using audio from another existing reel, you must include the `originalVideoId` in the multipart form data as shown above.

**Important Note for UI:** In the feed/reels response API (`getAllVideos`), the backend will natively return the exact name of the original creator in the `songTitle` and `singerName` fields. You do not need to do any UI string manipulation (it will no longer prefix it with "Original Sound - "). Just render the `songTitle` directly in your audio selection and feed interfaces!

---

## Example Implementation (Flutter/Dart)

```dart
final uri = Uri.parse('https://your-api.com/uploadvideo?userId=$userId');
var request = http.MultipartRequest('POST', uri);

// 1. Add Type
request.fields['type'] = 'image_carousel';
request.fields['caption'] = 'Enjoying the sunset! #vibe #carousel';

// 2. Add multiple images to the SAME 'images' field
for (var imagePath in selectedImagePaths) {
  request.files.add(await http.MultipartFile.fromPath(
    'images', // Key MUST be 'images'
    imagePath,
    contentType: MediaType('image', 'jpeg'),
  ));
}

var response = await request.send();
```

## Example Implementation (JavaScript/Axios)

```javascript
const formData = new FormData();
formData.append('type', 'image_carousel');
formData.append('caption', 'My travel highlights');

// Append multiple files to the same key 'images'
selectedFiles.forEach((file) => {
  formData.append('images', file);
});

const response = await axios.post(`/uploadvideo?userId=${userId}`, formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
```

## Troubleshooting: "Separate Reels" Issue
If your upload results in multiple separate reels:
1. Ensure your loop is adding files to the **same** `FormData` or `MultipartRequest` object.
2. Ensure you are calling `request.send()` or `axios.post()` **only once** after the loop finishes.
3. Verify that you are using the field name `images`.
