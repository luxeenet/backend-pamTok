# Snippe Payment Integration - Frontend Documentation

This document describes the backend API endpoints exposed for the frontend to integrate Snippe Payments (Mobile Money, Card, QR).

## Base URL
`/client/snippe`

## Required Headers

| Header Name | Required | Description |
| :--- | :--- | :--- |
| `key` | **Yes** | The secret API key of the server (defined in `.env`). |

> [!IMPORTANT]
> All endpoints require the **`key`** header. Failure to provide this will result in a `400 Bad Request` with the error `Unpermitted infiltration`. DO NOT use `Authorization: Bearer <token>` for this endpoint.

---

## 1. Initiate Payment

Use this endpoint to start a payment for either Mobile Money or Card.

**Endpoint:** `POST /client/snippe/pay`

### Request Body

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `userId` | String | Yes | The ID of the user purchasing coins |
| `coinPlanId` | String | Yes | The ID of the coin plan |
| `paymentType` | String | Yes | `mobile`, `card`, or `dynamic-qr` |
| `phone` | String | No* | Phone number (Required for `mobile` if not set in user profile) |
| `name` | String | No | Customer name (Fallback: full name from profile) |

> [!IMPORTANT]
> For **Mobile Money** (`paymentType: "mobile"`), the `phone` number is **Required**. It will be formatted automatically to Tanzania standard (`255XXXXXXXXX`) if it starts with `0`.

### Example Payload

#### Mobile Money
```json
{
  "userId": "60d0fe4f5311236168e109ca",
  "coinPlanId": "65b2a1a1f1b1c1d1e1f1a1b1",
  "paymentType": "mobile",
  "phone": "0781000000"
}
```

#### Card Payment
```json
{
  "userId": "60d0fe4f5311236168e109ca",
  "coinPlanId": "65b2a1a1f1b1c1d1e1f1a1b1",
  "paymentType": "card"
}
```

### Response

#### Success (Mobile/QR)
```json
{
  "status": true,
  "message": "Payment initiated successfully.",
  "data": {
    "reference": "9015c155-9e29-4e8e-8fe6-d5d81553c8e6",
    "status": "pending",
    "expires_at": "2026-03-25T05:04:54Z"
  }
}
```

#### Success (Card)
```json
{
  "status": true,
  "message": "Payment initiated successfully.",
  "data": {
    "payment_url": "https://tz.selcom.online/paymentgw/checkout/...",
    "reference": "2e0bcc5f-92ca-44f9-8c1b-4d2966d9921f",
    "status": "pending"
  }
}
```
> [!TIP]
> **For Card Payments**: You must redirect the user to the `payment_url` received in the response to complete the payment.

---

## 2. Trigger/Retry USSD Push

Use this endpoint for **Mobile Money** if the customer missed the initial push notification or it timed out.

**Endpoint:** `POST /client/snippe/push/:reference`

### Path Parameters

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `reference` | String | The payment `reference` returned by the `/pay` endpoint |

### Request Body (Optional)

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `phone` | String | No | Send push to a different phone number (Defaults to original payer phone) |

### Example Payload
```json
{
  "phone": "+255787654321"
}
```

### Response
```json
{
  "status": true,
  "message": "USSD push sent successfully",
  "data": {
    "reference": "pi_a1b2c3d4e5f6",
    "status": "pending",
    "phone": "+255787654321"
  }
}
```

---

## 3. How It Works Flow (Native App Integration)

Since the app is Native (Mobile) and the layout requires redirecting to a payment page for **Card** or **QR**, the backend uses `redirect_url` configured with HTTPS URLs.

To integrate this in a Native App safely, follow the **WebView Interception Pattern**:

### 🔄 The Workflow

1.  **Selection**: User selects a coin plan and chooses **Card**.
2.  **Initiate Call**: The app calls `/client/snippe/pay` with `paymentType: "card"`.
3.  **Extract URL**: The backend returns a data object containing `payment_url` (e.g., `https://tz.selcom.online/...`).
4.  **Open WebView**:
    *   Open the `payment_url` in a **WebView** inside the app (e.g., Flutter `webview_flutter`, React Native `react-native-webview`, or Native standard views).
5.  **Listen to Navigation (Interception)**:
    *   Configure the WebView to **listen to URL changes** (Navigation Listener / Delegate).
    *   Check every loaded URL.
    *   If the URL **Starts With** your configured `redirect_url` (e.g., `https://realapi.pamtok.com/client/snippe/payment-success`) OR `cancel_url` (`https://realapi.pamtok.com/client/snippe/payment-cancel`):
        *   **CLOSE upper WebView container** immediately.
        *   Do **NOT** let the WebView navigate further or render an error page if it is not accessible.
6.  **Verify Status**:
    *   After closing the WebView, show a Loading/Polling screen ("Processing Payment").
    *   **Poll the backend** or use **Sockets** to check for the user's coin balance update (since webhooks are asynchronous and can take up to 3-5 seconds to reconcile).

---

> [!TIP]
> **Interception Example (Pseudo Custom Header logic / Navigation)**
> ```dart
> // Example Flutter Navigation Interception
> WebView(
>   initialUrl: paymentUrl,
>   navigationDelegate: (NavigationRequest request) {
>     if (request.url.startsWith("https://realapi.pamtok.com/client/snippe/payment-success")) {
>        Navigator.pop(context); // Close WebView
>        showSuccessDialog();    // Show processing/sucess
>        return NavigationDecision.prevent;
>     }
>     return NavigationDecision.navigate;
>   },
> )
> ```

---

