# Message Badges & Requests Integration Guide

This guide explains how to implement real-time-like badge counts for unread messages and pending message requests on the frontend.

---

## 1. API Endpoint Overview

Use this endpoint to fetch all necessary badge counts in a single call.

### Endpoint
`GET /client/chat/getBadgeCounts`

### Request Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `userId` | String | Yes | ID of the logged-in user |
| `key` | String | Yes | API Secret Key from `.env` |

### Success Response (200 OK)
```json
{
  "status": true,
  "message": "Badge counts retrieved successfully.",
  "unreadChatCount": 5,
  "unreadMessageRequestCount": 2,
  "totalBadgeCount": 7
}
```

---

## 2. Display Logic

### Main Chat Icon (Navigation Bar)
Use `totalBadgeCount` for the red badge on the main chat icon. This includes both unread messages and new message requests, ensuring users are notified of all new activity.

> [!TIP]
> Displaying a total count encourages users to enter the chat section even if they only have new requests.

### Inside Chat List Screen
1. **Message Requests Button**: Use `unreadMessageRequestCount` to show a badge on the "Requests" or "Message Requests" entry point.
2. **Individual Chats**: The `unreadChatCount` represents the sum of unread messages across all accepted conversations.

---

## 3. Implementation Strategy (Flutter Example)

### Step 1: Create a Data Model
```dart
class BadgeCounts {
  final int unreadChatCount;
  final int unreadMessageRequestCount;
  final int totalBadgeCount;

  BadgeCounts({
    required this.unreadChatCount,
    required this.unreadMessageRequestCount,
    required this.totalBadgeCount,
  });

  factory BadgeCounts.fromJson(Map<String, dynamic> json) {
    return BadgeCounts(
      unreadChatCount: json['unreadChatCount'] ?? 0,
      unreadMessageRequestCount: json['unreadMessageRequestCount'] ?? 0,
      totalBadgeCount: json['totalBadgeCount'] ?? 0,
    );
  }
}
```

### Step 2: Fetch Data
Fetch the badge counts in the following scenarios:
1. When the app returns from background (Lifecycle Resume).
2. When the user opens the Home screen.
3. Periodically (e.g., every 60 seconds) using a Timer.

```dart
Future<BadgeCounts?> fetchBadgeCounts() async {
  final response = await http.get(
    Uri.parse('$baseUrl/client/chat/getBadgeCounts?userId=$userId&key=$apiKey'),
  );

  if (response.statusCode == 200) {
    final data = jsonDecode(response.body);
    if (data['status'] == true) {
      return BadgeCounts.fromJson(data);
    }
  }
  return null;
}
```

---

## 4. UI Best Practices

- **Zero Count**: Hide the badge if the count is `0`.
- **Large Numbers**: If the count is > 99, display it as `99+`.
- **Real-time feel**: Even without web sockets, the `totalBadgeCount` ensures that any new message request (which doesn't yet have a chat topic) is captured and shown to the user immediately upon refreshing.

### Summary of Fields
| Field | UI Location | Rationale |
|-------|-------------|-----------|
| `totalBadgeCount` | Home/Nav Chat Icon | High-level "unseen activity" indicator |
| `unreadChatCount` | Chat Tab Header | Standard unread message count |
| `unreadMessageRequestCount` | Request Folder/Button | New "stranger" messages indicator |
