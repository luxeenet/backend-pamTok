# Frontend Implementation Guide: Deep Link Stability & Cold Start Fixes

This guide provides the necessary steps to ensure deep links work reliably in the PamTok (Shortie) app, specifically addressing the "blank screen" issue on cold starts and ensuring accurate navigation to associated content using **GetX**.

---

## 1. Understanding the Problem

*   **Warm Start**: The app is already in the background. Reactivated via `onNewIntent` (Android).
*   **Cold Start**: The app is completely closed. The deep link is passed as the initial intent when starting the Launcher Activity.
*   **The "Blank Screen"**: Typically occurs because:
    1.  The app doesn't check for the initial link in its startup sequence.
    2.  The splash screen or authentication logic interrupts/overwrites the deep link navigation.

---

## 2. Core Implementation Strategy

We will use the best practice of checking for an **Initial Link** and listening to a **Link Stream**. 

### 2.1 Dependencies
Ensure you are using a reliable deep link package (recommend `app_links` or `uni_links`).

```yaml
dependencies:
  app_links: ^3.5.0 # Recommended for modern Flutter/Android compatibility
```

### 2.2 Centralized Deep Link Controller
Create a `DeepLinkController` that is initialized at app start.

```dart
class DeepLinkController extends GetxController {
  final AppLinks _appLinks = AppLinks();
  StreamSubscription? _linkSubscription;

  @override
  void onInit() {
    super.onInit();
    initDeepLinks();
  }

  Future<void> initDeepLinks() async {
    // 1. Handle Cold Start (Initial Link)
    final Uri? initialLink = await _appLinks.getInitialAppLink();
    if (initialLink != null) {
      handleDeepLink(initialLink);
    }

    // 2. Handle Warm Start (Link Stream)
    _linkSubscription = _appLinks.uriLinkStream.listen((Uri? uri) {
      if (uri != null) {
        handleDeepLink(uri);
      }
    });
  }

  void handleDeepLink(Uri uri) {
    print("Received Deep Link: $uri");
    
    // Parse parameters
    final String path = uri.path;
    final Map<String, String> params = uri.queryParameters;

    // Route logic
    if (path.contains('/v/')) { // Example: Video/Reel link
      String videoId = path.split('/').last;
      navigateToContent('/video_view', {'videoId': videoId});
    } else if (path.contains('/u/')) { // Example: User profile
      String userId = path.split('/').last;
      navigateToContent('/profile', {'userId': userId});
    }
  }

  void navigateToContent(String route, Map<String, dynamic> arguments) {
    // delay slightly to ensure GetMaterialApp is ready and splash is gone
    Future.delayed(Duration(milliseconds: 500), () {
      Get.toNamed(route, arguments: arguments);
    });
  }

  @override
  void onClose() {
    _linkSubscription?.cancel();
    super.onClose();
  }
}
```

---

## 3. Fixing the "Cold Start Blank Screen"

The blank screen usually happens because `main()` initializes the app, but then some other logic (like a Splash Screen or Auth Check) calls `Get.offAllNamed()`, which wipes the navigation stack and ignores the deep link.

### 3.1 The Solution: "Deferred Navigation"

1.  **Initialize the DeepLinkController** in `main.dart` or your root binding.
2.  **In your SplashScreen/Startup logic**, check if a deep link was pending before navigating to Home.

**Optimized Startup Pattern:**

```dart
// inside SplashScreenController or AuthController
void checkAppStatus() async {
  await Future.delayed(Duration(seconds: 2)); // Show splash
  
  bool isLoggedIn = await authService.isLoggedIn();
  
  // check if DeepLinkController has an active request
  if (deepLinkController.hasPendingLink) {
    // Let the deep link controller handle navigation
    return; 
  }

  if (isLoggedIn) {
    Get.offAllNamed('/home');
  } else {
    Get.offAllNamed('/login');
  }
}
```

---

## 4. Native Configuration Checklist

### 4.1 Android (AndroidManifest.xml)
Ensure your intent filter is in the **Launcher Activity** (usually `.MainActivity`).

```xml
<intent-filter android:autoVerify="true">
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="https" android:host="links.pamtok.com" />
</intent-filter>
```
> [!IMPORTANT]
> `android:launchMode="singleTask"` or `singleTop` is critical to ensure `onNewIntent` works without creating multiple app instances.

### 4.2 iOS (Info.plist / runner.entitlements)
- Add **Associated Domains** in Xcode: `applinks:links.pamtok.com`
- Ensure Info.plist has the URL schemes matching your branding.

---

## 5. Verification Checklist

- [ ] **Cold Start**: Force stop app -> click link -> App opens to content.
- [ ] **Warm Start**: App in background -> click link -> App brings content to foreground.
- [ ] **Parameter Accuracy**: Verify `videoId` or `userId` are correctly parsed from the URL.
- [ ] **Auth Edge Case**: Click link while logged out -> App shows login -> after login, navigates to content.

---

## 6. Summary for Frontend Team
1.  Use `app_links` to capture both initial and stream links.
2.  Use a global `GetxController` to manage link state.
3.  Add a small delay (`Future.delayed`) before navigating to ensure the rendering engine is ready.
4.  Prevent Splash screens from overriding deep link navigation by checking for pending links during the startup sequence.
