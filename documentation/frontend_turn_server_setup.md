# Dedicated TURN Server (Coturn) Setup Guide

When hosting live streams across continents (e.g., Africa to America), users are often behind firewalls or symmetric NATs that block Direct P2P. A **TURN (Traversal Using Relays around NAT)** server acts as a fallback node to safely relay high-bandwidth video traffic.

Below is the complete setup guide to deploy your own open-source Coturn nodes on any Linux VPS (Ubuntu 20.04+).

---

## 🛠️ Step 1: Server Prerequisites

You need a regular Ubuntu VPS with a static Public IP. Make sure to open the following ports on your Firewall (UFW or AWS Security Group):

*   **Port 3478 (TCP & UDP)** - Standard STUN/TURN Listening
*   **Port 5349 (TCP & UDP)** - Secure TLS Listening (Optional)
*   **Ports 49152 - 65535 (UDP)** - Relay Allocation Range

---

## 📦 Step 2: Install Coturn

Connect to your VPS via SSH and run:

```bash
sudo apt update
sudo apt install coturn -y
```

### Enable Background Execution
Open the configuration file:
```bash
sudo nano /etc/default/coturn
```

Ensure the line below is uncommented (remove the `#`):
```text
TURNSERVER_ENABLE=1
```

---

## ⚙️ Step 3: Configuration (`turnserver.conf`)

Open the main configuration file:

```bash
sudo nano /etc/turnserver.conf
```

Delete or comment everything and paste the following baseline config:

```text
# ---- Core Configuration ----
listening-port=3478
alt-listening-port=5349 # Optional Secure

# ---- Network binds ----
listening-ip=0.0.0.0
external-ip=YOUR_SERVER_PUBLIC_IP

# ---- Authentication Mode (Secure Dynamic-Auth) ----
# 🔑 Enable the Secret-based authentication for time-limited tokens:
use-auth-secret
static-auth-secret=YOUR_CHOSEN_SECRET_KEY
realm=pamtok.com # Use your app domain

# ---- Relay allocation window ----
min-port=49152
max-port=65535

# ---- Safe defaults for Relay ----
fingerprint
lt-cred-mech
no-multicast-peers
no-stdout-log
```

> [!IMPORTANT]
> **Replace `YOUR_SERVER_PUBLIC_IP`** with the static IP of your VPS.
> **Replace `YOUR_CHOSEN_SECRET_KEY`** with a long random string (e.g., `pamtok_super_secret_123`). This key must match the backend's secret key.

---

## 🚀 Step 4: Restart & Enable Service

Save the file (`CTRL + O` then `ENTER`), then restart the daemon:

```bash
sudo systemctl restart coturn
sudo systemctl enable coturn
```

### Verify Status
Check status to verify it's listening:
```bash
sudo systemctl status coturn
```

---

## 📱 Step 5: Update the Flutter App (Dynamic Strategy)

Instead of hardcoding credentials, the Flutter app must query the backend API to retrieve time-locked tokens dynamically.

### Flutter Implementation
Add a query handler to fetch available ice servers right before initializing the WebRTC Peer Connection:

```dart
import 'package:http/http.dart' as http;
import 'dart:convert';

Future<Map<String, dynamic>> fetchIceServers() async {
  try {
    final response = await http.get(
      Uri.parse('https://YOUR_BACKEND_URL/client/setting/getIceServers'),
      headers: { "secret-key": "YOUR_SECRET_KEY" } // if strictly required by middleware
    );
    final data = json.decode(response.body);
    return data['iceServers'];
  } catch (e) {
    print("Error fetching ICE servers: $e");
    return []; // fallback to STUN maybe
  }
}

// Inside LiveController/Connection Logic
Future<void> setupConnection() async {
  final iceServers = await fetchIceServers();
  
  Map<String, dynamic> configuration = {
    "iceServers": iceServers,
    "sdpSemantics": "unified-plan",
  };
  
  // Create pc = RTCPeerConnection(configuration);
}
```

---

## 🌐 Phase 2: Create the Backend API (Already Configured)

The Node.js backend manages the dynamic tokens using **HMAC-SHA1** encryption signed by the `static-auth-secret`. This is already implemented at:

`GET /client/setting/getIceServers`

### Dynamic Auth Verification Node.js Example logic:
If you need to reproduce this elsewhere, the signature formula is:
```javascript
const crypto = require('crypto');

const secret = "YOUR_CHOSEN_SECRET_KEY"; 
const unixTimestamp = parseInt(Date.now() / 1000) + 24 * 3600; // 24hr valid
const username = `${unixTimestamp}:pamtok_user`;

const password = crypto
    .createHmac('sha1', secret)
    .update(username)
    .digest('base64');
```

