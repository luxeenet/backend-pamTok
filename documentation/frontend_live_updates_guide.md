# 🛠️ Frontend Integration Guide - Live Enhancements & Paid Streams

This guide outlines the frontend changes required to integrate the new **Live Follow Status Sync** and **Paid Stream Entry (Viewer Fees)** features in the live room modules.

---

## 👂 1. Live Follow Status Sync (Initial State)

To resolve issues where the "Follow" button incorrectly shows when a viewer re-enters a room, the backend now responds with the viewer's follow status for all participants up-front.

### 🔌 Socket Event: `liveRoomConnect` (Response State Update)

When connecting, the backend populates `followedSpeakerIds` with a list of user IDs that you (the connecting user) already follow.

#### **Response Data Structure:**
```json
{
  "eventType": "liveRoomConnect",
  "liveHistoryId": "65c3b1e2e4b0c12a3d4e5f6g", 
  "followedSpeakerIds": [
    "65c3b1e2e4b0c12a3d4e5f6h", 
    "65c3b1e2e4b0c12a3d4e5f6i"
  ]
}
```

> [!TIP]
> **Frontend Action required:** 
> - On receiving `liveRoomConnect` payload:
> - Seed your local array or state management cache with the `followedSpeakerIds` list directly.
> - This prevents UI flicker while re-evaluating follow buttons during room transitions.

---

## 🎟️ 2. Paid Stream Entry (Viewer Fees)

Moderators and Creators can now charge a **Viewer Cost** (coins) for joining a live stream.

### 🌐 A. REST API: Creating Live Stream
When the Creator emits `liveUser` (Starts stream), they can now submit a `viewerEntryCost` parameter.

#### **Request Example:**
- **URL**: `/liveUser` (GET/POST supported)
- **Parameters**:
  - `viewerEntryCost`: `100` (Number of coins required to view)
  - _(Existing params still apply: `liveType`, `speakerEntryCost`, `maxSpeakers`, etc.)_

---

### 🔌 B. Socket Connection: `join-live` 
Inside `join-live`, the backend enforces the charge.

- **Condition 1**: User is Creator/Moderator -> **Free entry** (exempt).
- **Condition 2**: User is a returning Viewer (previously paid this session) -> **Free entry** (session persistence).
- **Condition 3**: User is a new Viewer with sufficient coins -> **Deducted immediately**.
- **Condition 4**: Insufficient coins -> **Blocked from room**.

#### **⛔ Error Handling (Insufficient Coins)**
If the viewer does not have enough coins backlisted inside current account grid:
Backend emits `liveError` and **halts WebRTC signaling**:

```json
{
  "message": "Insufficient coins to view this live stream."
}
```

> [!IMPORTANT]
> **Frontend Action required:**
> - Listen for `"liveError"` event inside the streams screen layout.
> - If `message` contains issues regarding insufficient coins for view stream:
>   - **Show bottom sheet dialog / coin prompt** letting users buy coins.
>   - **Automatically trigger leaving the streaming session screen** or redirecting backwards securely.

---

## ⚙️ 3. Real-Time Settings Updated

When settings change (Goals or Fees), the backend emits `liveSettingsUpdated` so the layout updates immediately without reconnecting.

### 🔌 Socket Event: `liveSettingsUpdated`

#### **Payload Structure:**
```json
{
  "speakerEntryCost": 50,
  "viewerEntryCost": 100,
  "goals": {
    "current": 10,
    "target": 100
  }
}
```

> [!NOTE]
> Ensure your layout listens to `liveSettingsUpdated` directly inside the context level so coin badges toggle correctly if a Creator modifies rule values mid-stream session structure gracefully.
