# High-Priority Push Notifications Integration Guide

This guide ensures that push notifications reach the user instantly and display as "heads-up" (popup) notifications even when the app is in the background or the device is idle.

---

## 1. Concept: Why High Priority?

- **Immediate Delivery**: High priority ensures FCM delivers the message immediately, bypassing power-saving modes (Doze mode) on Android.
- **Heads-up Display**: On Android 8.0+, "Heads-up" (popup) notifications require a high-importance notification channel.
- **iOS Priority**: Uses `apns-priority: 10` to ensure the device wakes up to show the notification.

---

## 2. Server Configuration (Done)
The backend is already configured to send the following payload:

```json
{
  "android": {
    "priority": "high",
    "notification": {
      "channelId": "high_importance_channel"
    }
  },
  "apns": {
    "headers": {
      "apns-priority": "10"
    },
    "payload": {
      "aps": {
        "contentAvailable": true
      }
    }
  }
}
```

---

## 3. Frontend Implementation (Flutter)

### Step 1: Add Dependencies
Ensure you have these plugins in `pubspec.yaml`:
```yaml
dependencies:
  firebase_messaging: ^14.7.10
  flutter_local_notifications: ^16.3.2
```

### Step 2: Create High-Importance Channel (Android)
You must initialize the notification channel in your `main.dart` or notification service.

```dart
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

const AndroidNotificationChannel channel = AndroidNotificationChannel(
  'high_importance_channel', // MUST match backend channelId
  'High Importance Notifications', // title
  description: 'This channel is used for important notifications.', // description
  importance: Importance.max, // Enables heads-up notification
);

final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin =
    FlutterLocalNotificationsPlugin();

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Create the channel on the device
  await flutterLocalNotificationsPlugin
      .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>()
      ?.createNotificationChannel(channel);
      
  runApp(MyApp());
}
```

### Step 3: Configure Firebase Messaging
Listen for messages and show them using local notifications if they don't pop up automatically.

```dart
FirebaseMessaging.onMessage.listen((RemoteMessage message) {
  RemoteNotification? notification = message.notification;
  AndroidNotification? android = message.notification?.android;

  if (notification != null && android != null) {
    flutterLocalNotificationsPlugin.show(
      notification.hashCode,
      notification.title,
      notification.body,
      NotificationDetails(
        android: AndroidNotificationDetails(
          channel.id,
          channel.name,
          channelDescription: channel.description,
          icon: 'launch_background', // Ensure this icon exists
          importance: Importance.max,
          priority: Priority.high,
        ),
      ),
    );
  }
});
```

---

## 4. Testing Checklist

- [ ] **Background Test**: App is closed → Push sent → Notification pops up at top of screen.
- [ ] **Foreground Test**: App is open → Push sent → Notification pops up.
- [ ] **Persistence**: Tap notification → App opens to correct screen (using `data` payload).
- [ ] **Permissions**: Ensure `requestPermission()` is called on iOS and Android 13+.

---

## 5. Troubleshooting

- **No Popup on Android?**
  - Verify the `channelId` string is exactly `high_importance_channel`.
  - Check if the user has disabled "Allow interruptions" in Android System Settings for this app.
- **No Sound?**
  - Ensure the channel is created with `importance: Importance.max`.
- **Delay on iOS?**
  - Ensure the APNs certificate is valid and not expired in the Firebase Console.
