# Frontend Integration Guide: Dynamic Currency and Withdrawal

This guide explains how the frontend should integrate the new dynamic currency conversion and withdrawal features. The backend now automatically handle local currency display based on the user's country and exchange rates.

## 1. Coin Plans (Buying)

For coin plans, the backend now returns **raw data**. Currency conversion for purchases is automatically handled by the App Store (Google Play or Apple App Store) based on the product key.

**Endpoint**: `GET /client/coinplan/get`

### Response Format
```json
{
  "status": true,
  "message": "Retrive CoinPlan Successfully",
  "data": [
    {
      "coin": 100,
      "amount": 1.00, // Original base amount
      ...
    }
  ]
}
```

### Frontend Implementation
- **Display**: Use the `data[i].amount` as the base price. The actual localized price will be fetched by the Google/Apple In-App Purchase (IAP) plugin using the `productKey`.
- **Note**: The backend logic for manual currency conversion has been commented out but is available for future use.

---

## 2. Withdrawal (Cashing Out)

The withdrawal system now supports both a custom ratio (e.g., 50 coins = $1) and automatic conversion to the user's local currency.

### I. Get Estimated Amount
Use this API to show the user how much money they will receive for their coins in their local currency.

**Endpoint**: `GET /client/withdraw/coinToAmount?coin={coins}&userId={userId}`

**Response**:
```json
{
  "status": true,
  "message": "The Coin converted to the amount.",
  "data": {
    "amount": "560.00",
    "currencySymbol": "Rs",
    "currencyCode": "PKR"
  }
}
```

**Implementation Note**:
- The `data` property is now an **object**, not a string/number.
- Pass `userId` to get the conversion in the user's local currency.

### II. Create Withdrawal Request
The calculation for the final withdrawal amount is now handled entirely on the server using the configured ratio and exchange rate.

**Endpoint**: `POST /client/withdraw/create`
**Body**:
```json
{
  "userId": "User ID",
  "coin": 100,
  "paymentGateway": "Bank Transfer",
  "paymentDetails": ["..."]
}
```

---

## 3. How to Set Up in Admin Panel

1.  **Base Currency**: The system uses a base currency (e.g., USD).
2.  **Exchange Rates**: In the **Currencies** section, set the `Exchange Rate` relative to your base currency (e.g., if 1 USD = 280 PKR, set the PKR exchange rate to `280`).
3.  **Withdrawal Ratio**: In **Settings**, set:
    - `Withdrawal Ratio Coin`: 50
    - `Withdrawal Ratio Amount`: 1
    This means 50 coins = 1 unit of your base currency (e.g., $1).
