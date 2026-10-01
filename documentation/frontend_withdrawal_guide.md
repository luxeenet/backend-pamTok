# Frontend Implementation Guide: Dynamic Withdrawal Ratio

This guide explains how the frontend should implement the updated withdrawal system. The backend now supports a dynamic ratio (e.g., 25 coins = 100 Tsh) instead of a simple division.

## New Setting Fields

The `Setting` object now includes two additional fields:
- `withdrawalRatioCoin`: The number of coins in the ratio.
- `withdrawalRatioAmount`: The amount in local currency for those coins.

## Amount Calculation Logic

When displaying the estimated amount to the user or before submitting a withdrawal request, use the following logic:

```javascript
const calculateWithdrawalAmount = (coin, settings) => {
  const ratioCoin = settings.withdrawalRatioCoin || 0;
  const ratioAmount = settings.withdrawalRatioAmount || 0;
  const minCoinForCashOut = settings.minCoinForCashOut || 1; // Fallback for legacy

  if (ratioCoin > 0 && ratioAmount > 0) {
    // New Dynamic Ratio Logic
    return ((coin / ratioCoin) * ratioAmount).toFixed(2);
  } else {
    // Legacy Fallback Logic
    return (coin / minCoinForCashOut).toFixed(2);
  }
};
```

### Example
If settings are `{ withdrawalRatioCoin: 25, withdrawalRatioAmount: 1000 }`:
- User inputs `50` coins.
- Result: `(50 / 25) * 1000 = 2000`.

## API Endpoints

### 1. Convert Coin to Amount (GET)
Use this endpoint to get the server-side calculated amount for a given number of coins.

**Endpoint**: `/client/withdraw/coinToAmount`
**Query Parameters**:
- `coin`: Number (The amount of coins to convert)

**Response**:
```json
{
  "status": true,
  "message": "The Coin converted to the amount.",
  "data": "2000.00"
}
```

### 2. Create Withdrawal Request (POST)
When creating a request, the backend will now automatically use the dynamic ratio if configured.

**Endpoint**: `/client/withdraw/create`
**Body**:
```json
{
  "userId": "User ID",
  "coin": 50,
  "paymentGateway": "Bank Transfer",
  "paymentDetails": ["Account Holder Name", "Account Number", "IFSC Code"]
}
```

## Admin Gateway Management

Admin can set up withdrawal payment gateways (Withdraw Methods). Each method has:
- `name`: Gateway name (e.g., "M-Pesa", "Bank Transfer")
- `details`: Array of field names that the user must provide (e.g., ["Phone Number", "Full Name"])

When a user selects a gateway, the frontend should dynamically generate input fields based on the `details` array of that gateway.
