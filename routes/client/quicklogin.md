# Quick Login (Login Type 3) API Documentation

This documentation provides instructions for frontend developers on how to implement the Quick Login functionality, which corresponds to `loginType: 3`.

## 1. Overview

Quick Login is a secure authentication method that allows users to register and log in using a username and password. It also includes features for managing linked devices and account recovery.

## 2. Endpoints

All endpoints are prefixed with `/client/user`.

### 2.1. Registration and Login

This endpoint handles both user registration and login.

- **Endpoint:** `POST /loginOrSignUp`
- **`loginType`:** 3

#### 2.1.1. Registration (New User)

When a new user registers, the backend will create a new user account, link the device, and provide a recovery key for future account recovery.

**Request Body:**

```json
{
  "username": "testuser",
  "password": "password123",
  "confirmPassword": "password123",
  "deviceId": "unique_device_id_1",
  "loginType": 3
}
```

**Success Response (201 Created):**

```json
{
  "message": "User created successfully",
  "recoveryKey": "encrypted_recovery_key"
}
```

**Error Responses:**

- **400 Bad Request:** Passwords do not match.
- **500 Internal Server Error:** Server-side error.

#### 2.1.2. Login (Existing User)

When an existing user logs in, the backend will verify their credentials. If the device is not already linked, it will be linked upon successful login.

**Request Body:**

```json
{
  "username": "testuser",
  "password": "password123",
  "deviceId": "unique_device_id_2",
  "loginType": 3
}
```

**Success Response (200 OK):**

```json
{
  "message": "Login successful"
}
```

**Error Responses:**

- **400 Bad Request:** Invalid credentials.
- **500 Internal Server Error:** Server-side error.

### 2.2. Change Password

This endpoint allows a logged-in user to change their password.

- **Endpoint:** `PATCH /changePassword`
- **Headers:** Requires `userId` to be sent in the request body, which will be validated by the `quickLoginMiddleware`.

**Request Body:**

```json
{
  "userId": "user_id_from_login",
  "oldPassword": "current_password",
  "newPassword": "new_password",
  "confirmPassword": "new_password"
}
```

**Success Response (200 OK):**

```json
{
  "message": "Password changed successfully"
}
```

**Error Responses:**

- **400 Bad Request:** Passwords do not match or invalid credentials.
- **401 Unauthorized:** Invalid or missing `userId`.
- **403 Forbidden:** User's `loginType` is not 3.
- **500 Internal Server Error:** Server-side error.

### 2.3. Get Linked Devices

This endpoint retrieves a list of all devices linked to the user's account.

- **Endpoint:** `GET /getLinkedDevices`
- **Query Parameters:** `userId`

**Request:**

`GET /getLinkedDevices?userId=user_id_from_login`

**Success Response (200 OK):**

```json
{
  "linkedDevices": ["unique_device_id_1", "unique_device_id_2"]
}
```

**Error Responses:**

- **401 Unauthorized:** Invalid or missing `userId`.
- **403 Forbidden:** User's `loginType` is not 3.
- **500 Internal Server Error:** Server-side error.

### 2.4. Remove Linked Device

This endpoint allows a user to remove a linked device from their account.

- **Endpoint:** `PATCH /removeDevice`
- **Headers:** Requires `userId` in the request body.

**Request Body:**

```json
{
  "userId": "user_id_from_login",
  "deviceId": "unique_device_id_to_remove"
}
```

**Success Response (200 OK):**

```json
{
  "message": "Device removed successfully"
}
```

**Error Responses:**

- **401 Unauthorized:** Invalid or missing `userId`.
- **403 Forbidden:** User's `loginType` is not 3.
- **500 Internal Server Error:** Server-side error.

### 2.5. Account Recovery

This endpoint allows a user to recover their account using their username and recovery key.

- **Endpoint:** `POST /recoverAccount`

**Request Body:**

```json
{
  "username": "testuser",
  "recoveryKey": "encrypted_recovery_key",
  "newPassword": "new_password",
  "confirmPassword": "new_password"
}
```

**Success Response (200 OK):**

```json
{
  "message": "Password changed successfully"
}
```

**Error Responses:**

- **400 Bad Request:** Passwords do not match, user not found, or invalid recovery key.
- **500 Internal Server Error:** Server-side error.

### 2.6. Regenerate Recovery Key

This endpoint allows a user to regenerate their recovery key.

- **Endpoint:** `PATCH /regenerateRecoveryKey`
- **Headers:** Requires `userId` in the request body.

**Request Body:**

```json
{
  "userId": "user_id_from_login",
  "password": "current_password"
}
```

**Success Response (200 OK):**

```json
{
  "message": "Recovery key regenerated successfully",
  "recoveryKey": "new_encrypted_recovery_key"
}
```

**Error Responses:**

- **400 Bad Request:** Invalid credentials.
- **401 Unauthorized:** Invalid or missing `userId`.
- **403 Forbidden:** User's `loginType` is not 3.
- **500 Internal Server Error:** Server-side error.
