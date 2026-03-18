# Rich Push Notifications Frontend Integration Guide (Flutter)

This guide provides instructions for the frontend team to handle the new rich notification payload sent by the backend. The payload now includes an **Image URL** (for big picture notifications) and a **Link** (for deep linking or external navigation).

---

## 1. Backend Payload Structure

The backend now sends the following fields in the `data` object of the FCM message:

```json
{
  "data": {
    "type": "ADMIN_NOTIFICATION", // or "VERSION_UPDATE", etc.
    "title": "Notification Title",
    "body": "Notification Body Content",
    "image": "https://placehold.co/600x400/orange/white?text=Update",
    "link": "https://shortie.app/updates",
    "click_action": "FLUTTER_NOTIFICATION_CLICK"
  }
}
```

---

## 2. Handling Notifications in Flutter

### Step 1: Handling Images (Android)

To display a "Big Picture" or "Rich" notification on Android, you must use the `image` field from the payload.

If you are using `flutter_local_notifications`:

```dart
// inside onMessage or background handler
Future<void> showRichNotification(RemoteMessage message) async {
  String? imageUrl = message.data['image'];
  
  BigPictureStyleInformation? bigPictureStyleInformation;
  
  if (imageUrl != null && imageUrl.isNotEmpty) {
    // Download image or use local asset
    final String largeIconPath = await _downloadAndSaveFile(imageUrl, 'largeIcon');
    final String bigPicturePath = await _downloadAndSaveFile(imageUrl, 'bigPicture');
    
    bigPictureStyleInformation = BigPictureStyleInformation(
      FilePathAndroidBitmap(bigPicturePath),
      largeIcon: FilePathAndroidBitmap(largeIconPath),
      contentTitle: message.data['title'],
      summaryText: message.data['body'],
    );
  }

  AndroidNotificationDetails androidPlatformChannelSpecifics = AndroidNotificationDetails(
    'high_importance_channel',
    'High Importance Notifications',
    importance: Importance.max,
    priority: Priority.high,
    styleInformation: bigPictureStyleInformation,
  );
  
  // Show notification
}

// Helper to download image
Future<String> _downloadAndSaveFile(String url, String fileName) async {
  final Directory directory = await getApplicationDocumentsDirectory();
  final String filePath = '${directory.path}/$fileName';
  final http.Response response = await http.get(Uri.parse(url));
  final File file = File(filePath);
  await file.writeAsBytes(response.bodyBytes);
  return filePath;
}
```

### Step 2: Handling Links (Deep Linking)

When a user taps the notification, you should retrieve the `link` from the `data` payload and navigate the user accordingly.

```dart
// In your notification tap listener (onSelectNotification or FirebaseMessaging.onMessageOpenedApp)
void onNotificationTapped(RemoteMessage message) {
  String? link = message.data['link'];
  
  if (link != null && link.isNotEmpty) {
    if (link.startsWith('http')) {
      // Open in browser or in-app webview
      launchUrl(Uri.parse(link));
    } else {
      // Handle internal deep link (e.g., app://profile/user123)
      Navigator.pushNamed(context, link);
    }
  }
}
```

---

## 3. iOS Rich Notifications

For iOS, to show images in push notifications, you must implement a **Notification Service Extension** in Xcode.

1.  In your `aps` payload, the backend already sets `mutable-content: 1`.
2.  The `image` URL is present in the `data` payload (or you can map it to `fcm_options.image`).
3.  The Service Extension will catch the notification, download the image from the URL, and attach it as a `UNNotificationAttachment`.

---

## 4. Testing Checklist

- [ ] **Rich Notification Test**: Send a notification from Admin Panel → Check if image displays in notification tray.
- [ ] **Link Test**: Tap the rich notification → Ensure it opens the correct link/destination.
- [ ] **Version Update Test**: Add a new version in Admin Panel → Verify all users receive a rich notification with the update link.
