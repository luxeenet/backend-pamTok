✦ Frontend Guide: Tracking Video Views

  This document provides instructions for frontend developers on how to
  interact with the backend API to record user views on videos
  accurately and efficiently.

  Overview

  To ensure that video views are counted correctly, the frontend must
  call the /logVideoView endpoint. This endpoint is designed to handle
  all the backend logic for incrementing view counts and recording view
  data for analytics. It replaces the previous method of using
  /createWatchHistory for view counting.

  ---

  Endpoints

  Log a Video View

  This is the primary endpoint for tracking video views. It should be
  called when a user has watched a significant portion of a video.

   - Endpoint: /logVideoView
   - Method: POST
   - Description: Logs a detailed record of a video view and increments
     the public view count for the video and the total views for the
     video's creator.

  Best Practices for Implementation

  To prevent spamming the endpoint and to ensure accurate view counts,
  the frontend should implement the following logic:

   1. Trigger the API Call After a Delay: Do not call the /logVideoView
      endpoint as soon as the video starts playing. Instead, trigger it
      after the user has watched a certain duration or percentage of the
      video (e.g., after 10 seconds or after 30% of the video has been
      watched). This ensures that only meaningful views are counted.
   2. Send as a Background Request: The API call to /logVideoView should
      be a background (asynchronous) request that does not block the UI
      or trigger any unnecessary UI rebuilds. The user should not be
      aware that the view is being logged.
   3. Call Only Once Per Viewing Session: The endpoint should only be
      called once per unique viewing session. For example, if a user
      watches a video, pauses it, and then resumes watching, you should
      not call the endpoint again.

  Request

   - Headers:
       - secret_key: The API secret key required for access.
   - Body (JSON):
       - userId (string, required): The unique identifier of the user
         who is watching the video.
       - videoId (string, required): The unique identifier of the video
         being watched.
       - watchSeconds (number, optional): The number of seconds the user
         has watched.
       - isCompleted (boolean, optional): Set to true if the user has
         watched the entire video.

   - Example Request:

    1     POST /logVideoView
    2     secret_key: YOUR_SECRET_API_KEY
    3     Content-Type: application/json
    4 
    5     {
    6       "userId": "60d21b4667d0d8992e610c85",
    7       "videoId": "60d21b4667d0d8992e610c99",
    8       "watchSeconds": 15,
    9       "isCompleted": false
   10     }

  Responses

   - Success Response:
       - Code: 200 OK
       - Content:

   1         {
   2           "status": true,
   3           "message": "View counted successfully."
   4         }

   - Owner View Ignored (Success Response):
       - Code: 200 OK
       - Content:

   1         {
   2           "status": true,
   3           "message": "Owner view ignored."
   4         }

   - Error Responses:

       - Missing Fields:
           - Code: 200 OK
           - Content:

   1             {
   2               "status": false,
   3               "message": "Missing required fields."
   4             }

       - Video Not Found:
           - Code: 200 OK
           - Content:

   1             {
   2               "status": false,
   3               "message": "Video not found."
   4             }

       - Server Error:
           - Code: 500 Internal Server Error
           - Content:

   1             {
   2               "status": false,
   3               "message": "Internal Server Error"
   4             }

  ---

  Create a Watch History Record (Deprecated for View Counting)

  The /createWatchHistory endpoint is now only used for creating a
  record in the user's watch history. It should no longer be used for
  counting views.

   - Endpoint: /createWatchHistory
   - Method: POST
   - Description: Creates a watch history record for a user and a video.

  Request

   - Query Parameters:
     - userId (string, required): The unique identifier of the user.
     - videoId (string, required): The unique identifier of the video.

   - Headers:
     - secret_key: The API secret key.
