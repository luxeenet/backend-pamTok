# Snippe Payment Exception & Navigation Guide

This document describes how the frontend should securely handle payment failures, cancellations, and state restorations so loading overlays don't get stuck.

---

## 1. Failures/Cancellations Socket.io Updates

To prevent your overlay loading spinner from being stuck forever on failures, the backend now emits a generic **`paymentUpdate`** event on the global room structure for non-completed terminal states (e.g., `failed`, `cancelled`, `expired`).

### 🛠️ Socket Event Setup

Listen to **`paymentUpdate`** in parallel with the standard successful `coinUpdate` listener:

```javascript
// 1. Listen for Success
socket.on("coinUpdate", (data) => {
    setState({ isLoading: false });
    showToast("Coins credited successfully! 🎉");
    // Navigate to wallet
});

// 2. [NEW] Listen for Failure / Cancellation
socket.on("paymentUpdate", (data) => {
    // data structure: { status: "failed" | "cancelled" | "expired", reference: "uniqueId" }
    
    if (data.status === "failed" || data.status === "cancelled" || data.status === "expired") {
         // ✅ 1. Unblock the interface (Hide Overlay)
         setState({ isLoading: false });
         
         // ✅ 2. Alert the user
         showToast(`Payment ${data.status}. Please try again.`);
    }
});
```

---

## 2. WebView Overrides to Prevent Stuck states

For **Card** and **QR Payments**, the guide states to intercept redirect URLs to close the WebView immediately.

Make sure you **reset the loading state** when implementing the navigation intercept flow:

```dart
// Example (Flutter WebView Navigation Intercept)
navigationDelegate: (NavigationRequest request) {
  if (request.url.contains('/client/snippe/payment-cancel')) {
      // 1. Close WebView widget
      Navigator.pop(context); 
      
      // 2. Explicitly stop parent overlay loading spinner!
      setState(() { _isProcessing = false; }); 
      
      showToast("Payment Cancelled.");
      return NavigationDecision.prevent;
  }
  return NavigationDecision.navigate;
}
```

---

## 3. absolute Fail-safe Fallback

As a safety measure for network instabilities, always append a timeout to your overlay view model (e.g., 60 seconds max-wait), after which the UI **automatically** sets `isLoading = false` with a warning callback request timeout to ensure absolute unblocking UX limits.
