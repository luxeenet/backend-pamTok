# Admin Panel: Active User Tracking Guide

This guide describes how to integrate the active user tracking feature into the admin panel.

## Endpoint Details

### Get Active Users
Returns a list of users currently connected to the application via Socket.io.

- **URL**: `/dashboard/activeUsers`
- **Method**: `GET`
- **Authentication**: Requires `secretKey` in headers (standard admin protection).

### Success Response
- **Status Code**: `200 OK`
- **Content**:
```json
{
  "status": true,
  "message": "Get active users currently using the app.",
  "count": 2,
  "users": [
    {
      "_id": "60d5ecb8b392d30015f69a1f",
      "name": "John Doe",
      "userName": "johndoe",
      "image": "storage/profiles/john.png"
    },
    {
      "_id": "60d5ecb8b392d30015f69a20",
      "name": "Jane Smith",
      "userName": "janesmith",
      "image": "storage/profiles/jane.png"
    }
  ]
}
```

## Frontend Integration Tips

1. **Real-time Updates**: Since this is a REST API, you can poll this endpoint every 30-60 seconds to keep the "Active Users" counter updated on the dashboard.
2. **User List**: You can display the names and images in a scrollable list or a table in the "System Status" section of the admin panel.
3. **Empty State**: If `count` is 0, display a message like "No users currently online".

## Implementation Note
The backend identifies "active" users as those having an active Socket.io connection. This is the most accurate real-time representation of current app usage.
