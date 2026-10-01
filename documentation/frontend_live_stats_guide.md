# 📊 Frontend Integration Guide - Live Stream Stats & Interactions

This guide describes how to integrate the new real-time counters and user profile triggers for live streams in the application layout.

---

## 📈 1. Consolidated Stats Broadcast (`liveStats`)

To provide a seamless, TikTok-like counting mechanic, the backend now pipes a single-fire consolidated stats object whenever live parameters mutate dynamically.

### 🔌 Socket Event: `liveStats`
**Broadcast Scope:** All participants in the live stream room layout.
**Trigger Frequency:** Increments on Viewer Join (`addView`), Viewer Exit (`lessView`), Chat Sent (`liveChat`), Heart Received (`liveHeart`), and Gift Credited (`gift`).

#### **Payload Structure:**
```json
{
  "liveHistoryId": "65c3b1e2e4b0c12a3d4e5f6g",
  "views": 142,        // Current active viewers watching now
  "hearts": 1204,      // Cumulative heart totals for this session
  "comments": 89,      // Cumulative total messages passed
  "gifts": 14          // Cumulative total gifts received
}
```

> [!IMPORTANT]
> **Frontend Implementation Layout Handling:**
> - Subscribing to node index `"liveStats"` provides the current ground truth state for the stream overlay screen.
> - Directly map these metrics to Top Bar count badges securely instead of relying on parsing individual increment counts on multiple distinct socket paths for simpler state management pipelines.

---

## 💬 2. Comment Thread Interaction triggers (`liveChat`)

To allow viewers to click on comments to view that specific user's user-profile dialog (e.g., Follow/Block triggers, bio drawer view), the broadcast now guarantees passing downstream indices securely.

### 🔌 Socket Event: `liveChat` (Response)

#### **Guaranteed Attribute Fields:**
```json
{
  "liveHistoryId": "65c3b1e2e4b0c12a3d4e5f6g",
  "text": "Great stream! absolute fire 🔥",
  "userName": "AlexRider",
  "userImage": "https://cdn.example.com/profiles/avatar2.jpg",
  "userId": "65c3b1e2e4b0c12a3d4e5f6u",   // 🆕 GUARANTEED BACKUP ID IN BROADCAST
  "date": "2026-03-19T17:40:02"
}
```

> [!TIP]
> **Frontend Tap Action setup layout:**
> - When generating Chat Bubbles inside the adapter level view tree, ensure you bind a listener setup specifically towards identifying container context triggers:
>   ```dart
>   // Example structure logic
>   GestureDetector(
>      onTap: () => showProfileDrawerDialog(context: context, userId: chatItem.userId),
>      child: Text(chatItem.userName, style: TextStyle(fontWeight: FontWeight.bold))
>   )
>   ```

---

## 🏎️ 3. Layout Performance best-use tips

- **Counters**: For highly recursive feeds (like Hearts pulsing), map the stats overlay update utilizing a standard Micro-Animation scale fade structure setup rather than redrawing heavy layouts entirely each incremental pass setup cycles correctly inside view contexts efficiently.

---

## 🛠️ 4. Advanced Moderation Actions (Long-Press dialog overlay)

To enable Creators and Moderators to manage interactions from context menus (triggered via Long-Press triggers on Chat Bubbles index list), connect layout taps securely:

### 🔌 Socket Event Trigger Paths Layout:

#### **A. Pin / Unpin Comment**
Allows highlighting a specific bubble index overlay.
*   **Emit Node Path**: `pinnedMessage` / `unpinMessage`
*   **Trigger Payload Scope**:
    ```json
    {
      "liveHistoryId": "64c92...",
      "messageId": "msg_001",
      "text": "Great stream!",
      "userName": "AlexRider",
      "userImage": "https://..."
    }
    ```
*   **Role Constraint**: Creator & Moderator only.

#### **B. Kick User**
Removes a participant from layout overlays recursively.
*   **Emit Node Path**: `kickUser`
*   **Trigger Payload Scope**:
    ```json
    {
      "liveHistoryId": "64c92...",
      "userIdToKick": "65c3b1..."
    }
    ```
*   **Role Constraint**: Creator & Moderator only.

#### **C. Mute / Unmute Chat**
Temporarily halts send triggers lock on specific inputs securely.
*   **Emit Node Path**: `muteUser` / `unmuteUser`
*   **Trigger Payload Scope**:
    ```json
    {
      "liveHistoryId": "64c92...",
      "userIdToMute": "65c3b1..." // or userIdToUnmute
    }
    ```
*   **Role Constraint**: Creator & Moderator only.

#### **D. Promote / Demote Moderator**
Handles authority overrides layout setup.
*   **Emit Node Path**: `promoteModerator` / `demoteModerator`
*   **Trigger Payload Scope**:
    ```json
    {
      "liveHistoryId": "64c92...",
      "targetUserId": "65c3b1..."
    }
    ```
*   **Role Constraint**: Creator (Host) **ONLY**.

---

## 🏆 5. Top Gifters Ranking (`getTopGifters`)

To display Top Top lists or handle Profile Click triggers from rankings efficiently, requests can fire downstream dynamically securely.

### 🔌 Socket Event Trigger: `getTopGifters`
*   **Payload structure sent**: `{ liveHistoryId: "...", hostUserId: "..." }`

### 🔌 Response Broadcast Event: `topGifters`
*   **Payload Array indices guarantees**:
    ```json
    {
      "topGifters": [
        {
          "_id": "65c3b1...",       // 🆕 Target this field layout securely on Tap Profile View triggers!
          "name": "David",
          "userName": "david_pro",   // 🆕 Full Profile details setup
          "image": "https://...",
          "totalCoins": 450
        }
      ]
    }
    ```

