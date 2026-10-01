# Frontend Guide: Dynamic Currency Support for Coins

To ensure that coin plans display the correct currency symbol based on the user's country, the frontend must be updated to pass the `userId` in the fetch request and use the dynamic symbol returned by the backend.

---

## 📡 1. Fetching Coin Plans with User Context

When fetching coin plans, you must now include the `userId` in the query parameters. This allows the backend to identify the user's country and look up the corresponding currency symbol.

-   **Endpoint**: `GET` `/client/coinPlan/getCoinplan`
-   **Query Parameters**:
    -   `userId`: (Required) The MongoDB `_id` of the logged-in user.
-   **Sample Request**:
    ```http
    GET /client/coinPlan/getCoinplan?userId=65e23a41bf...&key=SECRET_KEY
    ```

---

## 📡 2. Updated Response Format

The backend now returns `currencySymbol` and `currencyCode` at the top level of the response.

-   **Response Sample (User in India)**:
    ```json
    {
      "status": true,
      "message": "Retrive CoinPlan Successfully",
      "data": [
        {
          "_id": "65e23a41bf...",
          "coin": 100,
          "amount": 10.0,
          "productKey": "com.app.coins100",
          "isPopular": false,
          "isActive": true
        }
      ],
      "currencySymbol": "₹",
      "currencyCode": "INR"
    }
    ```

---

## 🛠️ 3. UI Implementation Details

Instead of hardcoding the `$` sign in the coin purchase screen, the frontend should dynamically prepend the `currencySymbol` to the `amount`.

### Logic for Displaying Price:
1.  Fetch the coin plans using the authenticated `userId`.
2.  Extract `currencySymbol` from the response.
3.  Iterate through the `data` array and display each plan's amount as:
    `{{currencySymbol}}{{amount}}` (e.g., `₹10` or `$10`).

> [!TIP]
> **Fallback Mechanism**: If `userId` is not provided or the user has not set their country, the backend will automatically return the system's default currency symbol (defined by the admin in the Settings panel).

---

## ⚠️ Important Note for IAP (In-App Purchases)

If you are using **Google Play Billing** or **Apple StoreKit**, the localized price and symbol returned by the store SDK (e.g., `productDetails.price`) should take precedence once the IAP connection is established. This backend update is primarily for:
1.  **Direct Purchases** (Stripe, Razorpay, etc.).
2.  **Price Previews**: Showing the price before the IAP SDK has finished loading/querying the products.
3.  **Cross-Platform Consistency**: Ensuring a unified professional look across all devices.
