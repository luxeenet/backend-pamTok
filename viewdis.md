# Frontend Guide: Using the Views API

This document provides instructions for frontend developers on how to interact with the backend API to record and display user views on videos.

## Overview

The "views" functionality is handled by two main processes:
1.  **Recording Views**: Creating a "watch history" record each time a user watches a video.
2.  **Retrieving View Counts**: Fetching aggregated view counts for individual videos or for a specific user's entire collection of videos.

---

## Endpoints for Retrieving View Counts

### 1. Get Views for a Single Video

To get the view count for a single video, you can use any endpoint that returns a video object. The primary endpoint for this is `getAllVideos`, which is used for the main feed.

- **Endpoint:** `/getAllVideos`
- **Method:** `GET`
- **Description:** Retrieves a feed of videos. Each video object in the response contains its view count.

#### Request

- **Query Parameters:**
  - `userId` (string, required): The unique identifier of the user requesting the feed.
- **Headers:**
  - `secret_key`: The API secret key for access.

- **Example Request:**
  ```http
  GET /getAllVideos?userId=60d21b4667d0d8992e610c85
  secret_key: YOUR_SECRET_API_KEY
  ```

#### Response Data Structure (for a single video object)

Each video object in the `data` array of the response will include these view-related fields:

```json
{
    "_id": "60d21b4667d0d8992e610c99",
    "caption": "My awesome video",
    "viewCount": 1500,
    "formattedViewCount": "1.5k",
    "..."
}
```

- **`viewCount`** (Number): The raw total number of views for the video.
- **`formattedViewCount`** (String): A user-friendly, formatted string of the view count (e.g., "1.5k", "2M").

---

### 2. Get All Videos For a Specific User

This endpoint retrieves all videos uploaded by a particular user, along with the view count for each video.

- **Endpoint:** `/videosOfUser`
- **Method:** `GET`
- **Description:** Fetches all videos for a specified user (`toUserId`).

#### Request

- **Query Parameters:**
  - `userId` (string, required): The ID of the currently logged-in user.
  - `toUserId` (string, required): The ID of the user whose videos you want to retrieve.

- **Example Request:**
  ```http
  GET /videosOfUser?userId=60d21b4667d0d8992e610c85&toUserId=60d21b4667d0d8992e610c88
  secret_key: YOUR_SECRET_API_KEY
  ```

#### Success Response

- **Code:** `200 OK`
- **Content:**
  ```json
  {
    "status": true,
    "message": "Videos of the particular user.",
    "data": [
      {
        "_id": "60d21b4667d0d8992e610c99",
        "caption": "Another video",
        "viewCount": 786,
        "formattedViewCount": "786",
        "..."
      }
    ]
  }
  ```
  The response is an array of video objects, each containing the `viewCount` and `formattedViewCount` fields.

---

### 3. Get Total Views for a User

To get the total combined views for all videos uploaded by a single user, use the user profile endpoint.

- **Endpoint:** `/getUserProfile`
- **Method:** `GET`
- **Description:** Retrieves the profile data for a specific user, including their total video views.

#### Request

- **Query Parameters:**
  - `userId` (string, required): The ID of the currently logged-in user.
  - `toUserId` (string, required): The ID of the user whose profile you want to retrieve.

- **Example Request:**
  ```http
  GET /getUserProfile?userId=60d21b4667d0d8992e610c85&toUserId=60d21b4667d0d8992e610c88
  secret_key: YOUR_SECRET_API_KEY
  ```

#### Success Response

- **Code:** `200 OK`
- **Content:**
  ```json
  {
    "status": true,
    "message": "Retrieve the profile information.",
    "userProfileData": {
      "user": {
        "name": "Test User",
        "userName": "@testuser",
        "totalViews": 52500,
        "..."
      },
      "totalFollowers": 1200,
      "totalFollowing": 150,
      "..."
    }
  }
  ```
- **`userProfileData.user.totalViews`** (Number): The sum of all view counts from all videos uploaded by this user.

---

## Endpoints for Recording View Counts

### Record a Video View

This endpoint creates a record indicating that a user has viewed a specific video. It should be called when a user begins watching a video. This endpoint is responsible for incrementing the view counts that are retrieved by the endpoints above.

- **Endpoint:** `/logVideoView`
- **Method:** `POST`
- **Description:** Logs a new view for a video. This will increment the `viewCount` on the video and the `totalViews` on the uploader's user profile. The backend ensures that a user cannot increment the view count on their own videos.

#### Request Body
```json
{
  "userId": "60d21b4667d0d8992e610c85",
  "videoId": "60d21b4667d0d8992e610c99",
  "watchSeconds": 30,
  "isCompleted": true
}
```
- **`userId`** (string, required): The ID of the user watching the video.
- **`videoId`** (string, required): The ID of the video being watched.
- **`watchSeconds`** (Number, optional): The duration in seconds the user watched the video.
- **`isCompleted`** (Boolean, optional): Set to `true` if the user watched the entire video.


#### Responses

- **Success Response (View Counted):**
  - **Code:** `200 OK`
  - **Content:**
    ```json
    {
      "status": true,
      "message": "View counted successfully."
    }
    ```
- **Success Response (Owner View Ignored):**
  - **Code:** `200 OK`
  - **Content:**
    ```json
    {
      "status": true,
      "message": "Owner view ignored."
    }
    ```
- **Error Responses:**

  - **Invalid Details:**
    - **Code:** `200 OK`
    - **Content:**
      ```json
      {
        "status": false,
        "message": "Missing required fields."
      }
      ```
  - **Video Not Found:**
    - **Code:** `200 OK`
    - **Content:**
      ```json
      {
        "status": false,
        "message": "Video not found."
      }
      ```