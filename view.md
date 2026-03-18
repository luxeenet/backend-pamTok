Frontend Guide: Implementing Video Views

  This document provides comprehensive instructions for frontend
  developers on how to interact with the backend API to record and
  display video and user view counts.

  Overview

  The "views" functionality allows you to track and display:
   1. The total number of views for each video.
   2. The total number of views for all videos uploaded by a specific
      user.

  This is accomplished by logging each time a user watches a video and
  then retrieving the aggregated counts from various endpoints.

  Complete Integration Flow

  Here’s a step-by-step example of how to implement the views feature:

   1. Display a Video Feed:
       * Call GET /getAllVideos to fetch a list of videos for the user's
         feed.
       * For each video object returned in the array, you will find a
         viewCount field. Display this count next to the video.

   2. User Watches a Video:
       * When the user starts playing a video, immediately send a
         request to POST /logVideoView.
       * Pass the userId of the viewer and the videoId of the video
         being watched.
       * This action is critical as it triggers the backend to increment
         the view counters.

   3. Display a User's Profile:
       * To show another user's profile page, call GET /getUserProfile.
       * The toUserId parameter should be the ID of the profile you want
         to display.
       * The response will contain a userProfileData object. Inside it,
         user.totalViews holds the sum of views from all of that user's
         videos. Display this value prominently on their profile.
       * The response also includes video and post arrays containing all
         content from that user. The videos in this array will also have
         their individual view counts.

  ---

  Endpoints

  1. Log a Video View

  This is the most important step. When a user watches a video, you must
  send a request to this endpoint to log the view. The backend uses
  these logs to calculate all view-related statistics.

   - Endpoint: /logVideoView
   - Method: POST
   - Description: Logs a new view for a video. This will increment the
     video's viewCount and the uploader's totalViews.

  Request Body

   - userId (string, required): The ID of the user watching the video.
   - videoId (string, required): The ID of the video being watched.
   - watchSeconds (number, optional): The duration in seconds the user
     watched the video.
   - isCompleted (boolean, optional): Set to true if the user watched
     the video to the end.

   - Headers:
     - secret_key: The API secret key required for access.

   - Example Request:

    1   POST /logVideoView
    2   Content-Type: application/json
    3   secret_key: YOUR_SECRET_API_KEY
    4 
    5   {
    6     "userId": "60d21b4667d0d8992e610c85",
    7     "videoId": "60d21b4667d0d8992e610c99",
    8     "watchSeconds": 30,
    9     "isCompleted": true
   10   }

  Responses

   - Success Response:
     - Code: 200 OK
     - Content:
   1     {
   2       "status": true,
   3       "message": "View counted successfully."
   4     }
      or

   1     {
   2       "status": true,
   3       "message": "Owner view ignored."
   4     }
      (The backend prevents a user from increasing the view count on
  their own videos).

   - Error Responses:
     - Code: 200 OK with status: false for business logic errors (e.g.,
       "Video not found"), or 500 for server errors.

  ---

  2. Get Videos with View Counts

  When you fetch a list of videos, the view count for each video is
  included in the response. There are two main endpoints for this.

  A. Get All Videos (for a feed)

   - Endpoint: /getAllVideos
   - Method: GET
   - Description: Retrieves a paginated list of videos, often used for a
     general "For You" or "Explore" feed. Each video object in the
     response contains a viewCount field.

   - Query Parameters:
     - userId (string, required): The ID of the user requesting the
       feed.
     - start (number, optional): The starting index for pagination
       (default: 1).
     - limit (number, optional): The number of videos to return
       (default: 20).

   - Example Response Snippet (Data Array):

   1   [
   2     {
   3       "_id": "60d21b4667d0d8992e610c99",
   4       "caption": "My cool video",
   5       "videoUrl": "storage/480p_1624416730386.mp4",
   6       "viewCount": 1500,
   7       // ... other video properties
   8     }
   9   ]

  B. Get Videos of a Specific User

   - Endpoint: /videosOfUser
   - Method: GET
   - Description: Retrieves all videos uploaded by a specific user. Each
     video object contains a totalViews field.
   - Note: In this specific endpoint, the field totalViews on each video
     object represents the view count for that individual video, not the
     user's total.

   - Query Parameters:
     - userId (string, required): The ID of the user making the request.
     - toUserId (string, required): The ID of the user whose videos you
       want to fetch.
   - Example Response Snippet (Data Array):

   1   [
   2     {
   3       "_id": "60d21b4667d0d8992e610c99",
   4       "caption": "Another video",
   5       "totalViews": 250, // This is the view count for THIS video
   6       // ... other video properties
   7     }
   8   ]

  ---

  3. Get a User's Profile with Total Views

  To display the total number of views a user has received across all
  their videos, you can fetch their profile.

  A. Get Another User's Profile

   - Endpoint: /getUserProfile
   - Method: GET
   - Description: Retrieves a summary of a user's profile, including
     their total view count across all their content.

   - Query Parameters:
     - userId (string, required): The ID of the user making the request
       (the viewer).
     - toUserId (string, required): The ID of the user whose profile you
       want to fetch.

   - Example Response:

    1   {
    2     "status": true,
    3     "message": "Retrieve the profile information.",
    4     "userProfileData": {
    5       "user": {
    6         "name": "Jane Doe",
    7         "userName": "@jane.doe",
    8         // ... other user fields
    9         "totalViews": 58430
   10       },
   11       "totalFollowers": 1200,
   12       "totalFollowing": 150,
   13       "totalLikesOfVideoPost": 8500,
   14       "video": [
   15           //... full video objects for this user
   16       ],
   17       "post": [
   18           //... full post objects for this user
   19       ]
   20     }
   21   }

  B. Get Own Profile

   - Endpoint: /getProfile
   - Method: GET
   - Description: Retrieves the profile of the currently logged-in user.
     The response includes the totalViews field directly in the user
     object.

   - Query Parameters:
     - userId (string, required): The ID of the logged-in user.

   - Example Response:

    1   {
    2     "status": true,
    3     "message": "The user has retrieved their profile.",
    4     "user": {
    5       "_id": "60d21b4667d0d8992e610c85",
    6       "name": "John Doe",
    7       "userName": "@john.doe",
    8       "totalViews": 102500,
    9       // ... other user fields
   10     }
   11   }




