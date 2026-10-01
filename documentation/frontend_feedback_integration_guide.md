# Frontend Integration Guide: Feedback Submission

This document explains how to correctly integrate the feedback submission API in the mobile app and resolve common authentication errors.

## API Endpoint Detail

- **Endpoint**: `POST /client/feedback`
- **Full URL Example**: `https://your-api-domain.com/client/feedback`

## Authentication & Headers

To avoid **401 Unauthorized** or **400 Bad Request** errors, ensure the following headers are included:

| Header | Value | Description |
| :--- | :--- | :--- |
| `Content-Type` | `application/json` | Required for JSON body parsing. |
| `key` | `YOUR_SECRET_KEY` | The application secret key found in the `.env` file (`secretKey`). |

## Request Body

The request body **must** include the `userId` to identify the authenticated user.

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `userId` | `String` | **Yes** | The unique ID of the user submitting feedback. |
| `rating` | `Number` | Yes | A rating between 1 and 5. |
| `feedback` | `String` | Yes | The textual feedback message. |
| `image` | `String` | No | Optional URL or Base64 string for an image attachment. |

### Example Request (Axios)

```javascript
import axios from 'axios';

const submitFeedback = async (userData, rating, comment) => {
  try {
    const response = await axios.post('/client/feedback', {
      userId: userData._id, // CRITICAL: Must be passed to avoid 401 error
      rating: rating,
      feedback: comment,
    }, {
      headers: {
        'key': 'YOUR_APP_SECRET_KEY' // Required by backend security middleware
      }
    });

    console.log('Success:', response.data.message);
  } catch (error) {
    if (error.response?.status === 401) {
      console.error('Resolution: Check if userId is valid and passed in the body.');
    }
    throw error;
  }
};
```

## Common Error Resolutions

### 401 Unauthorized
> [!IMPORTANT]
> This occurs if the `userId` is missing from the request body or if the `userId` provided does not exist in the database.
> **Fix**: Ensure the logged-in user's ID is included in the JSON body as the `userId` field.

### 400 Unpermitted infiltration
> [!WARNING]
> This occurs if the `key` header is missing or incorrect.
> **Fix**: Verify the `key` header matches the `secretKey` defined in the backend environment variables.
