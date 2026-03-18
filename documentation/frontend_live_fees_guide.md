# Frontend Guide: Live Streaming Fees (Join & Speaker)

This guide outlines the flow and socket events for handling **Viewer Entry Fees** and **Speaker Fees** in the live streaming interface.

---

## 📅 1. Viewer Entry Fees

Viewers may be charged a one-time fee to watch a specific live stream session.

### 🔄 Flow
1. **Fetch Room State (`liveRoomConnect`)**: Connect to obtain stream configuration (costs, moderators, etc.).
   - > [!WARNING]
   - > `liveRoomConnect` **does NOT** join the socket room for receiving video/chat broadcasts. It is strictly state sync only.
2. **Check Cost**: 
   - Inspect `viewerEntryCost` (if > 0).
   - Check if current user is the host, a moderator, or in `paidViewers`.
3. **Prompt User (Mandatory)**: Verify coins and prompt: *"Join for X coins?"*.
4. **Authorization & Join (`addView` & `join-live`)**:
   - Both events strictly require passing **`confirmPay: true`** in the payload JSON to authorize fee transfer.
   - **Exclusive Lock**: The backend prevents double-charging across concurrent socket requests.
   - **Atomic Transfer**: The system safely deducts from the viewer **and credits to the creator** concurrently.

### 🚨 Error Handling
If the user lacks coins, or misses consent:
- **Event**: `liveError`
- **Data**: `{ message: "...", needsConfirm: true/false, amount: 50 // Coins required }`

> [!IMPORTANT]
> **Action Required**: Listen for `liveError`. If `needsConfirm: true`, show a Dialog prompting for payment. The dialog should read **`amount`** from the payload to display the cost. Clicking Confirm must trigger the join with `confirmPay: true`.

---

## 🎤 2. Speaker Fees

Users may be charged a fee to become a speaker (guest) or join the audio/video panel.

### 🔄 Flow
1. **Check Cost**: Inspect `speakerEntryCost` from the room state.
2. **Request to Speak**:
   - Prompt: *"Requesting to speak costs X coins. Proceed?"*.
   - If confirmed, emit `requestSpeaker`.
3. **Moderator Approval**:
   - Moderator emits `approveSpeaker`.
   - Backend emits `speakerApproved` strictly as a clearance check. **No coins are cut yet**.
4. **Finalize & Payment (`joinAsSpeaker`)**:
   - User listens for `speakerApproved`.
   - Show a **Second Confirmation**: *"Approved! Pay X coins to enter panel?"*
   - Clicking Confirm emits `joinAsSpeaker` with payload `{ confirmPay: true }`.
   - Backend atomicity deducts from speaker and credits creator.

### 🚨 Error Handling
If the speaker lacks coins upon Finalize:
- Backend emits `liveError` to the socket: `{ message: "Insufficient coins to join as speaker." }`

---

## 🛠️ Socket Event Checklist

| Event Name | Role | Usage/Action |
| :--- | :--- | :--- |
| `liveRoomConnect` | Both | Initial state sync. **Does NOT join the broadcast room**. |
| `addView` | Viewer | Increases view count. Requires `confirmPay: true`. |
| `join-live` | Both | WebRTC setup. Viewers require `confirmPay: true`. |
| `requestSpeaker` | Viewer | Ask to speak. |
| `joinAsSpeaker` | Speaker | Finalizes joining grid panel (requires `confirmPay: true`). |
| `liveError` | Both | **CRITICAL LISTEN**. Handles `needsConfirm` hooks for displaying prompts. |

---

## 🔔 3. State & Notifications

### `liveFeeNotification`
The backend emits this to trigger alerts on cash payouts. Highly recommended to bind it inside the live view list or overlay.

| Emitted To | Type | Payload Struct | Usage |
| :--- | :--- | :--- | :--- |
| **Creator** | `viewer_entry` | `{ amount, senderName, message }` | Alert Creator that a viewer paid entry. |
| **Viewer** | `viewer_entry` | `{ amount, creatorName, message }` | Inform Viewer of deduction. |
| **Creator** | `speaker_entry` | `{ amount, senderName, message }` | Alert Creator that a speaker paid entry. |
| **Speaker** | `speaker_entry` | `{ amount, message }` | Inform Speaker of deduction. |

---

---

## 🚨 4. Critical Frontend Safety Rules (Anti-Bypass)

To fully prevent streams bypassing fees or rendering incorrect amounts, the frontend engineer **must** adhere to these lifecycle rules:

### 🛑 A. Handling Dialog 'Cancel'
If the user clicks **Cancel** on the payment confirmation prompt (`needsConfirm: true` dialog):
1.  **Do NOT stay on the stream UI**. The frontend **must** immediately navigate the user **away** from the live stream view (e.g., `Navigator.pop()`, `back()`, or return to streams grid).
2.  **Do NOT trigger signaling**: Connection listeners should be guarded until confirmation succeeds.

### 📊 B. Correct Amount Rendering
Do not hardcode coin counts or pull strictly from the local state list config which might be cached or lagging:
1.  When displaying the dialog, **always inspect the `amount` field** in the `liveError` data payload.
    -   Example payload: `{ message: "Payment required", needsConfirm: true, amount: 50 }`
2.  Use the payload `amount` directly in the prompt dialog text: `"Pay ${error.amount} coins to join?"`.

### ⚡ C. Connection Deferred (WebRTC)
1.  **Delay signaling initiation**: Do not call `join-live` until the user either bypasses check (if `cost == 0` implicitly or previously paid) or hits **Success** after paying.
2.  Relying strictly on `liveRoomConnect` for screen layout setup ensures that media flows only follow formal handshakes.

---

> [!TIP]
> **Double Check**: Ensure the dialog handler prevents memory retaining loops before calling consecutive sockets on close button toggles.
