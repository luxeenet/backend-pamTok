# Frontend Integration Guide: Dynamic TURN / ICE Credentials

WebRTC Peer Connections (used for live streaming) often fail when continuous user-to-user connections are blocked by symmetric NATs or corporate firewalls. A **TURN server** acts as a reliable relay node safely traversing bandwidth.

To guard against unauthorized bandwidth relay overheads, the backend provides **Time-Locked Dynamic Credentials** signed with HMAC-SHA1.

---

## 🔗 1. Fetching Credentials (Node API)

The client application **must** query the server prior to initializing any `RTCPeerConnection` instance to obtain currently valid list definitions.

*   **Endpoint:** `/client/setting/getIceServers`
*   **Method:** `GET`
*   **Access Requirements:** Access relies on standard configuration secrets (handled automatically by `checkAccessWithSecretKey` middleware).

### 📤 Sample Response
```json
{
  "iceServers": [
    {
      "urls": "stun:stun.l.google.com:19302"
    },
    {
      "urls": "turn:1.2.3.4:3478",
      "username": "1774348245:pamtok_user",
      "credential": "J2wBwsP3XNE+55EMxZ4qDsC4MRQ="
    },
    {
      "urls": "turn:1.2.3.4:3478?transport=tcp",
      "username": "1774348245:pamtok_user",
      "credential": "J2wBwsP3XNE+55EMxZ4qDsC4MRQ="
    }
  ]
}
```

---

## 📱 2. Flutter / Dart Integration

Integrate the continuous retrieval function triggers prior to initializing any live hosting or streaming viewer state machine hooks.

### Step A: API Fetch Handler
Create a function inside your controller (e.g., `LiveController`) to query the bridge:

```dart
import 'package:http/http.dart' as http;
import 'dart:convert';

class WebRTCConfigService {
  static const String baseUrl = "https://api.yourdomain.com"; // Replace with config baseUrl
  
  static Future<List<Map<String, dynamic>>> fetchIceServers() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/client/setting/getIceServers'),
      );

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (data['iceServers'] != null) {
          // Convert to required dynamic formats
          return List<Map<String, dynamic>>.from(data['iceServers']);
        }
      }
      return [];
    } catch (e) {
      print("Failed to fetch ICE servers: $e");
      return []; // fallback to defaults if strictly necessary
    }
  }
}
```

---

### Step B: Connection Setup
Execute the fetch trigger right before spawning node relays:

```dart
import 'package:flutter_webrtc/flutter_webrtc.dart';

class LiveController {
  RTCPeerConnection? _peerConnection;

  Future<void> initializeConnection() async {
    // 1. Fetch dynamic ICE Servers
    final iceServers = await WebRTCConfigService.fetchIceServers();

    if (iceServers.isEmpty) {
       print("Warning: No TURN servers loaded. Direct P2P might fail for viewers behind NATs.");
    }

    // 2. Wrap into Standard configuration struct
    Map<String, dynamic> rtcConfiguration = {
      "iceServers": iceServers.isNotEmpty ? iceServers : [
         {"urls": "stun:stun.l.google.com:19302"} // hard fallback
      ],
      "sdpSemantics": "unified-plan",
    };

    // 3. Spawning Connection
    _peerConnection = await createPeerConnection(rtcConfiguration);
    
    // Add tracks, setup signaling, etc.
  }
}
```

---

## ⚠️ 3. Best Practices & Edge Cases

1.  **Lifetime Limits:** Dynamic Credentials generally expire after **24 hours**. If a live session runs extremely long, users arriving late might utilize expired items unless the stream is rebuilt. However, credentials are generally read *once* per join session, which is sufficient.
2.  **Loading Overheads:** Await the ICE servers fetch trigger *before* attempting `createPeerConnection`. Initializing with flat lists will delay allocate connections making stream join black-screen triggers likely if direct setups fail.
3.  **Authentication Middlewares:** If the app headers rely on `secret-key` headers verification setup, ensure they are appended to HTTP headers safely.

---

> [!TIP]
> Testing connectivity constraints? Use the standard network debugger inside `chrome://webrtc-internals` on desktop emulators to monitor relay allocations on `RTCPeerConnection`.
