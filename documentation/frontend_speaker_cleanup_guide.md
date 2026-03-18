# Frontend Guide - Speaker List & Grid Management

To resolve speaker interference and "ghost grids" (stale/duplicate windows), the frontend must properly handle WebRTC connection lifecycles based on backend standard events.

---

## 👂 1. Socket Events to Listen To

### 🟢 `speakerListUpdate` (Array of Speakers)
The backend broadcasts this whenever the list changes (join, leave, kick, disconnect).
*   **Data Structure**:
    ```json
    [
      {
        "userId": "12345",
        "name": "Speaker Name",
        "socketId": "xyz123",
        "isMicOn": true,
        "isCamOn": false,
        "isMutedByModerator": false
      }
    ]
    ```
*   **Required Action**: 
    1.  Compare the array with your currently rendered speaker grids (by `userId`).
    2.  If a `userId` is present in your local list but **NOT** in the new update, you **must immediately dismantle their grid**:
        *   💡 `peerConnection.close()` the connection to that user.
        *   💡 `mediaStream.getTracks().forEach(track => track.stop())` to release media drivers.
        *   💡 Destroy/remove the UI grid element.
    3.  If a `userId` is new, wait for `user-connected` to initiate WebRTC or answer offers.

---

### 🔴 `user-disconnected` (String: socketId)
Triggered fast-path whenever a socket goes offline.
*   **Required Action**:
    1.  Identify if any active WebRTC `PeerConnection` is attached to this `socketId`.
    2.  Dismantle it immediately (Close the track and element).
    *   *Note: This acts as an immediate fail-safe before database write propagation triggers `speakerListUpdate`.*

---

## 🔊 2. Fixing Audio Cancellation & Interference

The "Muffled sound" or "Some speakers drown out others" is typically caused by **duplicate or stale streams** holding audio drivers open. If the cleanup is applied properly, it will fix this. 

However, make sure to configure **WebRTC Audio Constraints** correctly on joining:

```javascript
navigator.mediaDevices.getUserMedia({
  audio: {
    echoCancellation: true, // Prevents Mic from picking up Speaker output
    noiseSuppression: true,  // Suppresses constant background static
    autoGainControl: true,  // Keeps volume normalized among speakers
  },
  video: { ... }
});
```

### ✅ Crucial Checklists:
1.  **Stop Local Audio Loop**: Do **NOT** bind your own camera/mic stream (`localStream`) into an `<audio>` or `<video>` element with `muted = false`. You will hear your own voice, which causes feedback cancellation loops in other users' AEC.
2.  **Mute Audio on Init**: Always set `<audio>` or `<canvas/render>` element buffers to `muted = true` initially whenever binding new elements, and switch them on after successful stream negotiation tracks trigger.
