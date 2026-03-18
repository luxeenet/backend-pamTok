# Frontend Fix Guide: Moderator Mic Toggle & Speaker Self-Camera

## Overview

This document covers **three topics**:

1. **Bug #1 — Moderator's mic toggle is one-way:** When a moderator mutes a speaker, the mic stays muted forever and can never be turned on again, even by the moderator.
2. **Speaker Self Mic Toggle:** How the logged-in speaker mutes/unmutes their own mic correctly.
3. **Bug #2 — Speaker cannot see their own camera** in the speaker grid.

---

## Bug #1: Moderator Mic Toggle Is One-Way (Stuck Muted)

### Root Cause (Backend)

The backend uses **two separate, conflicting socket events** for mic control:

| Event | Sender | Purpose |
|---|---|---|
| `toggleSpeakerMedia` | Speaker themselves | Speaker toggles their own mic/cam |
| `moderatorMuteSpeaker` | Moderator | Moderator forces mute/unmute |

When a moderator mutes a speaker via `moderatorMuteSpeaker`, the backend sets:
```js
speaker.isMuted = true;
speaker.isMutedByModerator = true;
```

Later, inside `toggleSpeakerMedia`, the backend has this guard:
```js
// If speaker is muted by moderator, block re-enable
if (speaker.isMutedByModerator && parsedData.value === true) {
  return socket.emit("liveError", { message: "You are muted by the moderator." });
}
```

**The problem is:** the moderator's own UI is also calling `toggleSpeakerMedia` when clicking the mic icon — which gets blocked by this guard. The moderator must **use `moderatorMuteSpeaker`** every time, not `toggleSpeakerMedia`.

---

### Fix: Moderator Must Use `moderatorMuteSpeaker` Event (Not `toggleSpeakerMedia`)

In your moderator UI, when the moderator taps the mic icon on a speaker card, emit **`moderatorMuteSpeaker`**, not `toggleSpeakerMedia`.

#### ✅ Correct (Dart/Flutter Example)

```dart
/// Called when the moderator taps the mic icon on a speaker card
void moderatorToggleSpeakerMic({
  required String liveHistoryId,
  required String moderatorId,
  required String targetUserId,
  required bool currentlyMuted, // current state from speakerList
}) {
  final bool wantToMute = !currentlyMuted; // toggle

  socket.emit('moderatorMuteSpeaker', {
    'liveHistoryId': liveHistoryId,
    'moderatorId': moderatorId,
    'userId': targetUserId,
    'mute': wantToMute,   // true = mute, false = unmute
  });
}
```

#### ❌ Wrong — Do NOT use this for moderator actions:
```dart
// This is for the SPEAKER themselves, not the moderator
socket.emit('toggleSpeakerMedia', {
  'liveHistoryId': liveHistoryId,
  'userId': targetUserId,
  'type': 'mic',
  'value': !currentlyMuted,
});
```

---

### Moderator UI: Detecting Which Event to Emit

Use the **current user's role** to decide which event to emit when the mic icon is tapped:

```dart
void onMicIconTapped(Speaker speaker) {
  final bool iAmModerator = controller.isModerator(currentUserId);
  final bool isMyOwnCard  = speaker.userId == currentUserId;

  if (isMyOwnCard || !iAmModerator) {
    // Speaker toggling their own mic
    socket.emit('toggleSpeakerMedia', {
      'liveHistoryId': liveHistoryId,
      'userId': currentUserId,
      'type': 'mic',
      'value': !speaker.isMicOn,
    });
  } else {
    // Moderator toggling someone else's mic
    socket.emit('moderatorMuteSpeaker', {
      'liveHistoryId': liveHistoryId,
      'moderatorId': currentUserId,
      'userId': speaker.userId,
      'mute': speaker.isMicOn, // if currently ON, mute = true
    });
  }
}
```

---

### Speaker: Reacting to Being Muted/Unmuted by Moderator

The backend emits `moderatorMutedYou` **directly to the speaker's socket** when a moderator acts on them. The speaker must listen and **actually disable/enable their local microphone track**.

```dart
socket.on('moderatorMutedYou', (data) {
  // data: { mute: true/false }
  final bool shouldMute = data['mute'];

  if (shouldMute) {
    // Physically disable local mic track
    localStream?.getAudioTracks().forEach((track) => track.enabled = false);
  } else {
    // Re-enable local mic track (moderator unmuted you)
    localStream?.getAudioTracks().forEach((track) => track.enabled = true);
  }

  // Update UI state
  controller.updateSpeakerMicState(currentUserId, isMicOn: !shouldMute);
});
```

> [!IMPORTANT]
> Do **not** show a "muted by moderator" lock on the UI that prevents the moderator from clicking the icon again. The toggle must always be clickable for the moderator. Only the speaker's own toggle button can be locked when `isMutedByModerator === true`.

---

### `speakerListUpdate` — How to Read `isMutedByModerator`

After any moderator action the server emits `speakerListUpdate`. Each speaker object contains:

```json
{
  "userId": "...",
  "name": "...",
  "socketId": "...",
  "isMicOn": false,
  "isCamOn": true,
  "isMutedByModerator": true
}
```

Use `isMutedByModerator` to **lock the speaker's own mic toggle** (they can't turn it on), but the **moderator's mic toggle for that speaker remains fully functional**.

```dart
// For the speaker's own card
bool canToggleMyOwnMic = !speaker.isMutedByModerator;

// For the moderator's view of any speaker card — ALWAYS true
bool canModeratorToggle = true;
```

---

## Speaker Self Mic Toggle (Logged-in Speaker's Own Mic)

The currently logged-in speaker can mute and unmute their **own** mic freely — unless a moderator has force-muted them.

### Step 1: Emit `toggleSpeakerMedia` on Button Tap

When the speaker taps the mic icon on their own card:

```dart
void onMyOwnMicTapped() {
  final Speaker me = controller.speakers.firstWhere(
    (s) => s.userId == currentUserId,
  );

  // Blocked if moderator muted this speaker
  if (me.isMutedByModerator) {
    showSnackBar('You are muted by the moderator.');
    return;
  }

  final bool wantMicOn = !me.isMicOn; // toggle current state

  // 1. Physically toggle the local audio track immediately (no lag)
  _localStream?.getAudioTracks().forEach((track) {
    track.enabled = wantMicOn;
  });

  // 2. Tell the server — it updates DB and broadcasts speakerListUpdate
  socket.emit('toggleSpeakerMedia', {
    'liveHistoryId': liveHistoryId,
    'userId': currentUserId,
    'type': 'mic',
    'value': wantMicOn,   // true = mic ON, false = mic OFF
  });
}
```

> [!IMPORTANT]
> Always **physically toggle the local audio track first** (step 1) for instant feedback — don't wait for the server round-trip. The `speakerListUpdate` that comes back will then confirm the state in the UI.

---

### Step 2: Disable the Button When Muted by Moderator

When `isMutedByModerator === true`, the speaker cannot unmute themselves. Visually lock their own mic button:

```dart
Widget buildMyMicButton(Speaker me) {
  final bool lockedByModerator = me.isMutedByModerator;

  return GestureDetector(
    onTap: lockedByModerator
        ? () => showSnackBar('Muted by moderator')
        : onMyOwnMicTapped,
    child: Icon(
      me.isMicOn ? Icons.mic : Icons.mic_off,
      color: lockedByModerator ? Colors.red : Colors.white,
    ),
  );
}
```

---

### Step 3: Listen for `speakerListUpdate` to Sync UI

After emitting `toggleSpeakerMedia`, the server saves to DB and broadcasts `speakerListUpdate` back to everyone. Update your local speaker list:

```dart
socket.on('speakerListUpdate', (data) {
  final List<Speaker> updated = parseSpeakers(data);
  controller.speakers = updated;
  controller.update(); // refresh UI
});
```

The speaker's own card will automatically reflect `isMicOn` from this update.

---

### Step 4: React to `moderatorMutedYou` (Moderator Overrides)

If a moderator mutes/unmutes the speaker mid-session, the speaker receives `moderatorMutedYou` on their socket. Always sync the local track:

```dart
socket.on('moderatorMutedYou', (data) {
  final bool shouldMute = data['mute'];

  // Physically apply
  _localStream?.getAudioTracks().forEach((track) {
    track.enabled = !shouldMute;
  });

  // UI feedback
  if (shouldMute) {
    showSnackBar('You were muted by the moderator.');
  } else {
    showSnackBar('The moderator unmuted your mic.');
  }
});
```

---

## Bug #2: Speaker Cannot See Their Own Camera in the Grid

### Root Cause

WebRTC only connects **remote peers** via `RTCPeerConnection`. When a speaker creates their own local stream for the camera, that stream is never added to the grid because:

1. The speaker grid is populated from `speakerListUpdate` → which contains `socketId` of remote peers.
2. The speaker's own `socketId` is in the list, but the frontend tries to get the video for it via a `RTCPeerConnection` — which doesn't exist for yourself.
3. Result: their own grid slot has no video source.

---

### Fix: Render Your Own Local Stream Directly (No WebRTC for Self)

When building the speaker grid, **check if the speaker's `socketId` matches your own socket ID**. If yes, render the **local video track** directly instead of a remote WebRTC stream.

```dart
Widget buildSpeakerVideoView(Speaker speaker) {
  final bool isMe = speaker.socketId == mySocketId;

  if (isMe) {
    // ✅ Render local stream (camera preview) directly
    return RTCVideoView(
      _localRenderer,  // pre-initialized with localStream
      mirror: true,    // front camera: mirror the video
      objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
    );
  } else {
    // Render remote peer stream
    final RTCVideoRenderer? remoteRenderer = controller.getRenderer(speaker.socketId);
    if (remoteRenderer == null) return const SizedBox();
    return RTCVideoView(
      remoteRenderer,
      objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
    );
  }
}
```

---

### ✅ Full Setup: How to Initialize Local Renderer for Self

Make sure you initialize your local renderer and attach the local stream to it **as soon as the speaker joins**:

```dart
final RTCVideoRenderer _localRenderer = RTCVideoRenderer();
MediaStream? _localStream;

Future<void> initLocalCamera() async {
  await _localRenderer.initialize();

  _localStream = await navigator.mediaDevices.getUserMedia({
    'video': {
      'facingMode': 'user', // front camera
      'width': {'ideal': 1280},
      'height': {'ideal': 720},
    },
    'audio': true,
  });

  // Key step: attach local stream to local renderer
  _localRenderer.srcObject = _localStream;

  // Also add local stream to all peer connections (for remote viewers)
  for (final track in _localStream!.getTracks()) {
    for (final pc in _peerConnections.values) {
      await pc.addTrack(track, _localStream!);
    }
  }
}
```

---

### Identifying Your Own Socket ID

Your socket ID is available immediately after connecting. Store it globally in your controller:

```dart
// On socket connect
socket.onConnect((_) {
  mySocketId = socket.id;
});
```

Then in `speakerListUpdate`, map each speaker's `socketId` against `mySocketId`:

```dart
socket.on('speakerListUpdate', (data) {
  final List<Speaker> speakers = parseSpeakers(data);
  controller.onSpeakerListUpdate(speakers);
});
```

```dart
// In controller
void onSpeakerListUpdate(List<Speaker> speakers) {
  this.speakers = speakers;
  // The grid widget will auto-detect isMe by comparing socketId
  update();
}
```

---

## Summary of Socket Events

| Event | Direction | When to Use |
|---|---|---|
| `toggleSpeakerMedia` | Speaker → Server | Speaker toggles **their own** mic or cam |
| `moderatorMuteSpeaker` | Moderator → Server | Moderator force-mutes/unmutes a speaker |
| `moderatorMutedYou` | Server → Speaker | Speaker receives this → physically toggle local audio track |
| `speakerListUpdate` | Server → All | Full speaker state: `isMicOn`, `isCamOn`, `isMutedByModerator` |

---

## Quick Checklist

**Moderator Mic Control**
- [ ] Moderator's mic icon tap on another speaker → emits `moderatorMuteSpeaker` (not `toggleSpeakerMedia`)
- [ ] Moderator's toggle button is **always clickable** (never locked by `isMutedByModerator`)

**Speaker Self Mic Toggle**
- [ ] Speaker's own mic icon tap → emits `toggleSpeakerMedia` with `type: 'mic'`
- [ ] Local audio track is toggled **immediately** (before server responds)
- [ ] Speaker's own mic button is **visually locked** (show red mic-off icon) when `isMutedByModerator === true`
- [ ] Speaker receives `moderatorMutedYou` → physically enables/disables local audio track + shows snackbar

**Speaker Self Camera in Grid**
- [ ] Speaker grid checks `speaker.socketId === mySocketId` → renders `_localRenderer`
- [ ] `_localRenderer.srcObject = _localStream` is set **immediately after** camera is captured
