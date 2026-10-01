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
| `address` | String | No** | Billing Address (**Required for `card` by gateway**, but defaulted in backend) |
| `city` | String | No** | Billing City |
| `state` | String | No** | Billing State |
| `postcode`| String | No** | Billing Postcode |
| `country` | String | No** | Country Code (e.g., `TZ`) |

> [!IMPORTANT]
> - For **Mobile Money** (`paymentType: "mobile"`), the `phone` number is **Required**.
> - For **Card Payments** (`paymentType: "card"`), the billing address fields are **Required** by the Snippe API. The backend provides default fallbacks (e.g., "Main Street", "TZ"), but the frontend can pass them to provide accurate billing details.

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
  "paymentType": "card",
  "address": "123 Main Street",
  "city": "Dar es Salaam",
  "state": "Dar es Salaam",
  "postcode": "11101",
  "country": "TZ"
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

> [!IMPORTANT]
> **Rate Limit Cooldown**: This endpoint enforces a **30-second cooldown** per payment reference node. If called consecutively within 30 seconds, it returns a `status: false` response with `error: "Rate limit exceeded"`.
> **Do NOT call this endpoint in an automated loop or mechanical timer on frontend.** It is intended strictly for manual user actions (e.g., clicking a "Resend Push" button).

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

## 3. How It Works - Card & QR (WebView Interception)

Since the app is Native (Mobile) and the layout requires redirecting to a payment page for **Card** or **QR**, use the **WebView Interception Pattern**:

### 🔄 The Workflow (Card)

1.  **Selection**: User selects a coin plan and chooses **Card**.
2.  **Initiate Call**: The app calls `/client/snippe/pay` with `paymentType: "card"`.
3.  **Extract URL**: The backend returns `payment_url`.
4.  **Open WebView**: Open the `payment_url`.
5.  **Listen to Navigation (Interception)**:
    *   Configure the WebView to **listen to URL changes**.
    *   If the URL **Starts With** your configured `redirect_url` (e.g., `/client/snippe/payment-success`) OR `cancel_url` (`/client/snippe/payment-cancel`):
        *   **CLOSE WebView container** immediately to hide redirect responses.
6.  **Show Professional HUD Loading & Real-time Sync**:
    *   After closing, show an **overlay loading screen** ("Processing payment...").
    *   The backend triggers a **Socket.io event** called `coinUpdate` to `globalRoom:${userId}` immediately when the webhook succeeds.
    *   **Listen to Socket event** to hide HUD and refresh balance safely.

---

## 4. How It Works - Mobile Money (Push USSD)

For **Mobile Money**, there is no redirect required. The gateway triggers a USSD prompt directly on the user's phone to enter their PIN.

### 🔄 The Workflow (Mobile Money)

1.  **Selection**: User selects a coin plan and chooses **Mobile Money**.
2.  **Initiate Call**: The App calls `/client/snippe/pay` with `paymentType: "mobile"` and `phone: "078..."`.
3.  **Response Handling**: Returns a `reference` and `status: "pending"`.
4.  **Show Professional Prompt Dialouge**:
    *   Immediately show a **beautiful Modal Popup** or **Dialog** with:
        *   "USSD Prompt Sent to [Phone Number]"
        *   "Please check your phone and enter your PIN."
        *   A Loading Spinner.
5.  **Listen to Socket event**:
    *   Listen to the **`coinUpdate`** socket event on `globalRoom:${userId}`.
    *   Once received:
        *   **Dismis the popup**.
        *   Show a beautiful **Success Checklist / Snackbar**.
        *   Navigate Back to Wallet / Refresh Balance.
6.  **Fail-safe (Polling / Retry Button)**:
    *   If the socket event doesn’t fire after 15-20 seconds (Customer timed out or didn't see prompt):
        *   Update the Dialog UI to show a **"Resend Push" button**.
        *   Clicking "Resend" calls `POST /client/snippe/push/:reference`.

> [!TIP]
> The backend API triggers the initial push mechanically on `/pay`. **Never** auto-fire a secondary push back after some delay on the frontend. Use manual Retry overlays strictly to respect the 30s server rate-limit.

---

## 5. Professional Frontend UI & Navigation State (Flutter/React Native)

To ensure the app feels "alive and alive" for the user while waiting for payment reconciliation, follow this **State & Navigation flow pattern**:

### 🛠️ State Setup (e.g., Flutter)

Create a stateful wrapper that manages the payment status overlay:

```dart
class PaymentScreenState extends State<PaymentScreen> {
  bool _isProcessing = false;
  String _statusText = "";

  void _onCoinUpdateReceived(dynamic data) {
    setState(() {
      _isProcessing = false; // Stop loading
    });
    // ✅ 1. Show Success dialog overlay or Snackbar
    showCelebrationalSnackbar("Added ${data['coin']} coins to your wallet! 🎉");
    
    // ✅ 2. Navigate BACK or to Wallet Screen automatically
    Navigator.of(context).pushNamedAndRemoveUntil('/wallet', (route) => false);
  }

  @override
  void initState() {
    super.initState();
    // Start listening to the socket Room immediately
    socket.on("coinUpdate", _onCoinUpdateReceived);
  }

  @override
  void dispose() {
    socket.off("coinUpdate", _onCoinUpdateReceived);
    super.dispose();
  }
}
```

### 📱 UI Render Workflow

#### **1. For Card Payments (WebView Overlay)**
*   **Show**: Make the WebView occupy the FULL viewport (overlay).
*   **Action**: When the navigation intercept is hit (starts with `/success`):
    *   **Hide WebView immediately**.
    *   Set `_isProcessing = true; _statusText = "Confirming Coins with Server...";`
    *   The app stays on this loading view! (Smooth loading spinner is shown).
    *   Once the Socket `coinUpdate` or Push Notification arrives: triggering `_onCoinUpdateReceived` removes the loading overlay and pushes to Wallet.

#### **2. For Mobile Money (USSD Dialog)**
*   **Action**: Clicking "Pay Now" shows full screen backdrop filter overlay with:
    ```dart
    if (_isProcessing) 
      Container(
        color: Colors.black54,
        child: Center(
          child: Column(
             children: [
                CircularProgressIndicator(),
                Text("Prompt Sent to [Phone Number]..."),
                Text("Waiting for authorization..."),
             ]
          )
        )
      )
    ```
*   The screen is blocked. The app is **alive** and waiting.
*   Once payment goes through in background, socket triggers, screen dimisses to wallet.

---
