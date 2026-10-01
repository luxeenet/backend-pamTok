# Admin Panel: Feedback Management Guide

This guide outlines the implementation of the Feedback Management module in the Admin Panel.

## 1. Feedback Overview Screen

A table or list view to display all feedback received from users via the app.

### Columns
- **User**: Display user name, username, and profile image (from `userId` population).
- **Rating**: 1-5 star visual representation.
- **Feedback**: The text content of the feedback.
- **Date**: The submission date (`createdAt`).
- **Status**: Visual indicator for "Pending" or "Solved/Reviewed".
- **Actions**:
    - **Mark as Solved**: Toggle status.
    - **Delete**: Remove inappropriate feedback.

---

## 2. API Integration

### Get Feedbacks
- **Endpoint**: `GET /admin/feedback/get`
- **Params**: `start` (skip), `limit` (count).
- **Response**:
```json
{
  "status": true,
  "message": "Feedbacks fetched successfully!",
  "total": 120,
  "feedbacks": [
    {
      "_id": "...",
      "userId": { "name": "John Doe", "username": "johndoe", "image": "..." },
      "rating": 5,
      "feedback": "Great app!",
      "status": 1,
      "createdAt": "2026-04-02T..."
    }
  ]
}
```

### Update Status (Toggle)
- **Endpoint**: `PUT /admin/feedback/status/:id`
- **Response**: Toggles status between 1 (Pending) and 2 (Solved).

### Delete Feedback
- **Endpoint**: `DELETE /admin/feedback/delete/:id`

---

> [!TIP]
> Use a "Star" icon component to render the `rating` value. A red dot or badge for "Pending" status helps admins identify new feedback quickly!
