# RTMP Stream Keys Integration Guide for Frontend

This document outlines how to integrate the newly added RTMP Stream Keys feature into the frontend (React/Flutter/Android/iOS).

## Overview
The backend now supports **RTMP Live Streaming**. This allows users (host/broadcaster) to go live using external third-party software like **OBS Studio**, **Streamlabs**, or any RTMP-capable broadcaster.

When a user begins broadcasting to their unique Stream Key, the backend will automatically set them as `live` and emit the necessary socket events to followers and the live room.

---

## 1. Get User Stream Key (API)

**Endpoint:** `GET /client/user/stream-key?userId=USER_ID`
**Headers:** `key: YOUR_SECRET_KEY`

This API returns the user's current Stream Key and the generic RTMP URL needed for their broadcasting software.

**Success Response (200 OK):**
```json
{
  "status": true,
  "message": "Stream key retrieved successfully.",
  "streamKey": "c1fdf4d5-45c5-4b53-90d1-xyz123abc555",
  "rtmpUrl": "rtmp://YOUR_SERVER_IP_OR_DOMAIN:1935/live"
}
```

If the user does not have a stream key, the `streamKey` value will be an empty string `""`.

---

## 2. Generate/Renew Stream Key (API)

**Endpoint:** `POST /client/user/stream-key?userId=USER_ID`
**Headers:** `key: YOUR_SECRET_KEY`

Call this API when the user presses "Generate Stream Key" or if they want to reset a leaked stream key for security purposes.

**Success Response (200 OK):**
```json
{
  "status": true,
  "message": "Stream key generated successfully.",
  "streamKey": "new-uuid-stream-key"
}
```

---

## 3. Broadcasting Instructions (For the User UI)

In the app, you will need to create a **"Stream Configuration" UI** for users who want to broadcast via PC/OBS. Display the following information to the user:

- **Server URL:** `rtmp://YOUR_SERVER_IP_OR_DOMAIN:1935/live` (Note: Replace with the actual production domain/IP running the Node.js backend).
- **Stream Key:** `c1fdf4d5-45c5-4b53-90d1-xyz123abc555`

**IMPORTANT:** Add a "Copy" button next to both fields for convenience. Remind the user *never* to share their stream key publicly.

---

## 4. Socket Events

The backend automatically hooks into the RTMP stream. When OBS pushes the stream to `rtmp://domain:1935/live/STREAM_KEY`, the backend's `prePublish` event triggers.

### What the backend automatically handles:
1. Validates the `STREAM_KEY`.
2. Marks the user's `isLive` status to `true`.
3. Creates a `LiveHistory` document in the database.
4. Emits `liveUserUpdated` socket event globally.
5. Sends Push Notifications to the user's followers.

### What the frontend viewers need to do:
When a backend RTMP stream goes live, the frontend can play back the stream using the built-in HTTP-FLV or HLS server provided by `node-media-server`.

**Playback URL Formats:**
- **FLV Player (Desktop/Web):** `http://YOUR_SERVER_IP_OR_DOMAIN:8000/live/STREAM_KEY.flv`
- **HLS Player (Mobile/Safari):** `http://YOUR_SERVER_IP_OR_DOMAIN:8000/live/STREAM_KEY/index.m3u8` (Note: HLS requires additional ffmpeg configurations on the backend, but HTTP-FLV is available out of the box).

When connecting to the viewing room, the standard WebRTC `join-live` signaling will still happen for the chat/viewer functionality, but for RTMP streams, the video player should just point to the `.flv` URL above.

---

## 5. Alternative Option: Custom Stream Links (.m3u8)

If a user already has a stream running on an external server (like AWS IVS, Mux, or their own setup) and just wants to broadcast that link to the community, they don't have to use the built-in RTMP Stream Key. 

They can go live directly by passing the `videoUrl` to the existing WebRTC go-live API:

**Endpoint:** `POST /client/liveUser/live?userId=USER_ID`
**Body:**
```json
{
  "videoUrl": "https://example.com/path/to/playlist.m3u8"
}
```

When they do this:
1. The user will be listed as `live` globally.
2. When viewers pull the active live user list (`GET /client/liveUser/getliveUserList`), the `videoUrl` field for this user will contain the provided stream link.
3. The frontend video player should simply load the `.m3u8` or external stream link directly from `videoUrl`, while still allowing users to join the WebRTC signaling room for live chat and gifting.

---

## 6. Ending the Stream
When the user clicks "Stop Streaming" in OBS, the RTMP connection closes. The backend `donePublish` event will automatically:
- Mark the user `isLive: false`.
- End the `LiveHistory`.
- Emit the `endLive` socket event to the viewer room.
- Kick viewers out of the active socket room automatically.

The frontend does not need to explicitly call an `endLive` API for RTMP broadcasts. However, if they used a **Custom Stream Link (Option 5)**, they should call the normal `endLive` socket event to terminate their session.

---

## 7. Save Live Feature

Users can explicitly "save" their custom RTMP live stream session **as well as external custom web streams (e.g., `.m3u8` links, AWS IVS, YouTube Live)**. This ensures that when a user closes their phone app, the live session will persist and not be forcefully ended. A saved live will persist until the user explicitly deletes/ends it. **If a user attempts to Go Live or generate a Stream Key while they have an active saved live, the backend will automatically resume their saved live session (returning the existing stream key or updating the saved live URL) instead of throwing an error.**

### Save Live Endpoint

**Endpoint:** `POST /client/user/save-live?userId=USER_ID`
**Headers:** `key: YOUR_SECRET_KEY`

Marks the user's active live stream session as "saved".

**Success Response (200 OK):**
```json
{
  "status": true,
  "message": "Live stream saved successfully."
}
```

### Delete Saved Live Endpoint

**Endpoint:** `POST /client/user/delete-saved-live?userId=USER_ID`
**Headers:** `key: YOUR_SECRET_KEY`

Ends and strictly cleans up an active "saved" live stream session. 

**Success Response (200 OK):**
```json
{
  "status": true,
  "message": "Saved live stream deleted successfully."
}
```

### Returning to a Saved Live (Frontend Flow)

When a user who has an active saved live session returns to the app and wants to continue broadcasting, the frontend should expect the following flow:

**1. For In-App Mobile Camera / Custom Links (Option 5):**
- **User Action:** The user navigates to the "Go Live" screen and clicks the "Go Live" button.
- **API Call:** The app calls `POST /client/liveUser/live?userId=USER_ID`.
- **Backend Behavior:** The backend detects the active saved live, seamlessly re-enters the user into their existing saved live session room, and updates the stream URL (if a new one is provided). It returns a successful response (`status: true`) with the live user data.
- **Frontend UI Flow:** The frontend should accept this success response, bypass any "create new stream" errors, and directly transition the user into the active host broadcasting room/view, exactly as it does when successfully starting a new live stream. The user is now securely back in their saved session interacting with their viewers.

**2. For PC/OBS Streaming (RTMP):**
- **User Action:** The user navigates to the "PC Stream" or "Generate Key" screen.
- **API Call:** The app calls either `GET /client/user/stream-key` or `POST /client/user/stream-key` to request their keys.
- **Backend Behavior:** Instead of throwing an error indicating an active live exists, the backend intercepts the request and simply returns their **existing `streamKey`** tied to the saved live session with a `status: true` response.
- **Frontend UI Flow:** The frontend accepts the response and displays the stream key and standard RTMP Server URL to the user. When the user starts streaming from OBS using that key, the RTMP server (`prePublish`) effortlessly resumes using the *same* `LiveHistory` dataset without firing start notifications again. Viewers will instantly see the stream resume in the same live room.

**3. Cleanup & Disconnects:**
- **OBS Disconnects (`donePublish`):** If the active `LiveHistory` session is marked `isSaved = true`, the socket rooms and `LiveUser` will stay intact when OBS stops. This prevents the auto-termination routine so viewers won't be abruptly disconnected if OBS drops signal temporarily.
- **Custom Links Disconnects:** Because there is no `donePublish` event for custom links, the stream lifecycle relies on the app. If the stream is marked explicitly as 'saved', the backend socket ignores the user's `disconnect` event when they close the app and keeps the custom link broadcasting to viewers.
- **Stopping Completely:** To permanently stop the live room and kick viewers out, the user must explicitly call the `/client/user/delete-saved-live` API.
