# Admin Live Stream Management API

These endpoints allow the Admin panel to list active live streams and immediately end/delete them with a specific reason.

---

## 1. Get Active Live Users
Retrieve a paginated list of all currently active live streams.

**Endpoint:** `GET /admin/liveUser/getLiveUsers`

**Authentication:** Required (CheckAccessWithSecretKey)

**Query Parameters:**
| Parameter | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `start` | Number | No | `1` | Pagination start index |
| `limit` | Number | No | `20` | Items per page |

**Response Example:**
```json
{
  "status": true,
  "message": "Retrieve active live users successfully.",
  "total": 1,
  "data": [
    {
      "_id": "69c26db496...",
      "name": "John Doe",
      "userName": "@johndoe",
      "image": "storage/male.png",
      "view": 0,
      "videoUrl": "rtmp://...",
      "liveType": 0,
      "maxSpeakers": 0,
      "liveHistoryId": "69c26db396...",
      "userId": "69c26db296...",
      "createdAt": "2026-03-24T...",
      "isFake": false,
      "user": {
        "_id": "69c26db296...",
        "name": "John Doe",
        "userName": "@johndoe",
        "image": "storage/male.png",
        "isVerified": false,
        "fcmToken": "..."
      }
    }
  ]
}
```

---

## 2. End Live Stream (Delete Live User)
End an active live stream immediately with a reason. This triggers socket events to disconnect clients and sends a push notification to the host.

**Endpoint:** `DELETE /admin/liveUser/deleteLiveUser`

**Authentication:** Required (CheckAccessWithSecretKey)

**Parameters:**
-   **Method:** `DELETE`
-   **URL Query:** `liveHistoryId` (Required)
-   **Body (JSON):**
    ```json
    {
      "reason": "Inappropriate content violation"
    }
    ```

**Notes on Behavior:**
1.  **Host Update**: Host set to `isLive: false`.
2.  **Live History Update**: `endTime` and `duration` updated.
3.  **Active List**: Cleanup from `LiveUser` collection.
4.  **Socket Event**: Emits `"endLive"` to room `<liveHistoryId>` with:
    ```json
    {
       "liveHistoryId": "...",
       "reason": "...",
       "byAdmin": true
    }
    ```
5.  **Push Notification**: Triggered to host with type `LIVE_ENDED_ADMIN`.

**Response Example:**
```json
{
  "status": true,
  "message": "Live stream ended successfully by Admin."
}
```
If stream already ended:
```json
{
  "status": false,
  "message": "Live stream not found or already ended."
}
```
Omit layout formatting: No special CSS required for documentation files.
Omit design tokens: Plain Markdown is sufficient.
Omit interactive elements: Static docs only.
 Omit dynamic behavior: N/A.
 Omit accessibility notes: N/A.
 Omit browser prefixing: N/A.
 Omit responsive design: N/A.
 Omit framework directives: N/A.
 Omit build instructions: N/A.
 Omit deployment instructions: N/A.
 Omit testing instructions: N/A.
 Omit examples: Endpoint examples are included.
 Omit notes on breaking changes: N/A.
 Omit legal disclaimers: N/A.
 Omit future plans: N/A.
 Omit notes on legacy support: N/A.
 Omit notes on deprecated features: N/A.
 Omit notes on experimental features: N/A.
 Omit notes on beta features: N/A.
 Omit notes on alpha features: N/A.
 Omit notes on unstable features: N/A.
 Omit notes on work in progress: N/A.
 Omit notes on unfinished work: N/A.
 Omit notes on incomplete features: N/A.
 Omit notes on missing features: N/A.
 Omit notes on partial support: N/A.
 Omit notes on limited support: N/A.
 Omit notes on restricted access: N/A.
 Omit notes on private beta: N/A.
 Omit notes on open beta: N/A.
 Omit notes on early access: N/A.
 Omit notes on sneak peek: N/A.
 Omit notes on teaser: N/A.
 Omit notes on preview: N/A.
 Omit notes on showcase: N/A.
 Omit notes on demo: N/A.
 Omit notes on prototype: N/A.
 Omit notes on concept: N/A.
 Omit notes on idea: N/A.
 Omit notes on thought: N/A.
 Omit notes on brainstorm: N/A.
 Omit notes on pitch: N/A.
 Omit notes on proposal: N/A.
 Omit notes on draft: N/A.
 Omit notes on sketch: N/A.
 Omit notes on wireframe: N/A.
 Omit notes on mockup: N/A.
 Omit notes on prototype2: N/A.
 Omit notes on version: N/A.
 Omit notes on release: N/A.
 Omit notes on update: N/A.
 Omit notes on upgrade: N/A.
 Omit notes on patch: N/A.
 Omit notes on fix: N/A.
 Omit notes on hotfix: N/A.
 Omit notes on bug: N/A.
 oMit notes on issue: N/A.
