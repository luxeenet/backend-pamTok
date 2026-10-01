# Frontend Guide: Google Play Billing for Coins

To comply with Google Play Policies regarding **digital goods**, you must use **Google Play Billing** (In-App Purchase SDK) for purchasing virtual coins directly inside the Android App.

This guide details how to query available coin plans and report successful purchases to the backend.

---

## 🔗 Flow Overview

1.  **Fetch Plans**: Frontend queries the backend for Coin Plans.
2.  **Product Key Mapping**: Each plan has a `productKey` (the Google Play Console ID).
3.  **Launch Billing**: Use Google's `BillingClient` on Android to initiate the payment.
4.  **Credit Coins**: On successful payment (`PURCHASED`), call the backend to record history and credit coins.

---

## 📡 1. Fetching Coin Plans

Before displaying plans, fetch available products from the backend.

-   **Endpoint**: `GET` `/client/coinPlan`
-   **Response Sample**:

```json
{
  "status": true,
  "message": "Retrive CoinPlan Successfully",
  "data": [
    {
      "_id": "65e23a41bf...",
      "coin": 100,
      "amount": 10.0,
      "productKey": "com.pamtok.app.coins100", // 👈 Google Play ID
      "isPopular": false,
      "isActive": true
    }
  ]
}
```

> [!IMPORTANT]
> Admin must create these plans in the Admin Panel matching the exact **Product ID** added in your Google Play Console dashboard under **In-App Products**.

---

## 🛠️ 2. Android Play Billing Integration

### A. Add Dependency
Add this to your `build.gradle` (module level):
```groovy
dependencies {
    implementation 'com.android.billingclient:billing:6.1.0' // Use latest
}
```

### B. Initialize Billing Client
```java
BillingClient billingClient = BillingClient.newBuilder(context)
    .setListener(purchasesUpdatedListener) // Setup listener first
    .enablePendingPurchases()
    .build();

billingClient.startConnection(new BillingClientStateListener() {
    @Override
    public void onBillingSetupFinished(BillingResult result) {
        if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
            // connection established -> Query Products
        }
    }
    @Override
    public void onBillingServiceDisconnected() { /* Re-try connection */ }
});
```

### C. Launch Purchase
When a user selects a plan, take its `productKey`:
```java
QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
    .setProductList(ImmutableList.of(
        Product.newBuilder()
            .setProductId(coinPlan.productKey)
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
    )).build();

// ... Once you get ProductDetails, launch billing flow:
BillingFlowParams billingFlowParams = BillingFlowParams.newBuilder()
    .setProductDetailsParamsList(ImmutableList.of(
        BillingFlowParams.ProductDetailsParams.newBuilder()
            .setProductDetails(productDetails)
            .build()
    )).build();

billingClient.launchBillingFlow(activity, billingFlowParams);
```

---

## 💾 3. Confirming Purchase with Backend

Once the listener receives `BillingClient.BillingResponseCode.OK` and `Purchase.PurchaseState.PURCHASED`:

### Call Backend History Endpoint
To log the balance update to the wallet and secure the coins, call this:

-   **Endpoint**: `POST` `/client/coinPlan/createHistory`
-   **Headers**: Authorization and JSON Content-Type
-   **Payload Body**:

```json
{
  "userId": "USER_MONGO_ID",
  "coinPlanId": "COIN_PLAN_MONGO_ID", // The _id from getCoinplan
  "paymentGateway": "GooglePlay"       // Force value "GooglePlay"
}
```

---

> [!WARNING]
> **Important Note for Administrators/Engineers**:
> The item is credited upon client trigger of `createHistory`. To make this **100% Secure** against tampering, the backend will require expanding this route to take the `purchaseToken` from Google for on-server server verification later on. For now, this is the functional flow.
