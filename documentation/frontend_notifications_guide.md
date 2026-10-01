# 📱 Frontend Notification Handling Guide (Flutter)

This guide is for the frontend team to handle Firebase Cloud Messaging (FCM) notifications correctly. It guarantees that users clicks trigger the right actions on content like **Videos, Posts, Chats, and Live Streams**.

---

## 1. 🏗️ FCM Payload Structure

The backend sends two strictly separated items in every trigger:
1.  **`notification`**: Contains `title`, `body`, and `image`. Automatic banners appear only when the application sits in the **background**.
2.  **`data`**: Primary item containing custom Key-Value pairs used for **routing logic** when the push is clicked.

### 📝 Core Data Parameters
Every notification's loaded `data` includes the following structure:

| Key | Type | Description |
| :--- | :--- | :--- |
| **`type`** | `String` | Discriminator trigger (Example: `LIKE`, `CHAT`). Matches payload types below. |
| **`contentId`** | `String` | Prime content target (Video ID, Post ID, or User ID depending on Type). |
| **`senderId`** | `String` | Trigger user identity. |
| **`senderName`**| `String` | Core sender payload name. |
| **`senderImage`**| `String` | Avatar pointer URL trigger. |
| **`ownerId`** | `String` | Content owner context (Authorization or loading scopes). |
| **`image`** | `String` | Rich banner preview URL items (e.g., Reel thumbnail) if attached. |
| **`link`** | `String` | Alternative Deep Link trigger values. |

---

## 2. 🧭 Notification Types & Actions Mapping

Load parameters into a custom switch loop parsing the `type` field to direct correctly:

| `type` Trigger | `contentId` Destination | Recommended Screen/Action |
| :--- | :--- | :--- |
| **`LIKE`** | Video / Post ID | Route to the specific **Video/Reel Player** or **Post Detail**. |
| **`POSTCOMMENT`** | Post ID | Jump to **Post Detail** and immediately expand the **Comment Flow**. |
| **`VIDEOCOMMENT`** | Video ID | Jump to **Video Player** and immediately expand the **Comment Flow**. |
| **`MENTION`** | Post / Video ID | Open the content item where explicitly flagged. |
| **`COMMENT`** | Post / Video ID | Open thread loading comments for associated feed items. |
| **`NEW_VIDEO`** | Video ID | Directly trigger the **Video Player** rendering the item. |
| **`REEL_BATTLE`** | Video ID / Battle ID | Load directly to **Reel Battle Arena** state screens. |
| **`CHAT`** | Sender User ID | Open **Direct Communication (DMs)** with the user (`senderId`). |
| **`LIVE_INVITE`** | Live History ID | Redirect trigger asking them to join the loaded **Live stream session**. |
| **`LIVE_FEE`** | Live History ID | Render update frames relative to stream receipts/Coin balances. |
| **`GIFT`** / **`GIFT_SENT`**| Gift ID / User ID | Frame redirects supporting log receipts or wallet balances. |
| **`ADMIN_NOTIFICATION`**| (Dynamic) | Redirect to static alert boards or in-app web views. |
| **`LIVE_ENDED_ADMIN`**| Live History ID | Show alert/dialog that stream ended by Admin & Return to Home. |

---

## 3. 🎯 Flutter Click & Handler Management

Use full lifecycle listener logic provided by `firebase_messaging`:

### 🚦 A. App was Terminated (Closed fully)
User touches the lockscreen banner loading the widget frame from scratch.

```dart
// Add into main() or initial controller load state
FirebaseMessaging.instance.getInitialMessage().then((RemoteMessage? message) {
  if (message != null) {
    _handleRouting(message.data);
  }
});
```

### 📲 B. App in Background (Minimized)
Banner clicks triggering app reload directly into front screen focus.

```dart
FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
  _handleRouting(message.data);
});
```

### 🟢 C. App in Foreground (Active)
Banner DOES NOT show on-screen. You ought to show in-app frame notifications through visual prompts (Snackbar/Toasts).

```dart
FirebaseMessaging.onMessage.listen((RemoteMessage message) {
  Get.snackbar(
    message.notification?.title ?? "Notifications",
    message.notification?.body ?? "",
    onTap: (_) => _handleRouting(message.data),
    snackPosition: SnackPosition.TOP,
  );
});
```

---

## 4. 🔗 Example: Navigation Router Routine

Structure standard switch setups using state management controllers (e.g., GetX, Provider) for quick navigation jumps:

```dart
void _handleRouting(Map<String, dynamic> data) {
  final String? type = data['type'];
  final String? contentId = data['contentId'];

  if (type == null || contentId == null) return;

  switch (type) {
    case "LIKE":
    case "NEW_VIDEO":
      Get.toNamed('/videoPlayer', arguments: {"videoId": contentId});
      break;

    case "POSTCOMMENT":
      Get.toNamed('/postDetails', arguments: {
        "postId": contentId,
        "autoExpandComments": true
      });
      break;

    case "VIDEOCOMMENT":
      Get.toNamed('/videoPlayer', arguments: {
        "videoId": contentId,
        "autoExpandComments": true
      });
      break;

    case "CHAT":
      // maps contentId back over to DM direct loads
      Get.toNamed('/chatRoom', arguments: {"receiverUserId": contentId});
      break;

    case "LIVE_INVITE":
       Get.toNamed('/liveStreamSession', arguments: {"liveHistoryId": contentId});
       break;

    default:
      print("Unhandled Notification Type Payload Encountered: $type");
  }
}
```
