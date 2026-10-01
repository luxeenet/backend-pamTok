# Frontend Autoplay Mechanics and Lifecycle State

This guide documents the standardized pattern for handling video playback, volume state, and autoplay across Reels and Shorts/Playlist components in the Flutter frontend. 

## The Problem with Build-Time Playback

Placing `play()`, `pause()`, or `seek()` directly inside a Flutter `build()` method is an anti-pattern. This causes:
- Audio stutters when the widget rebuilds unexpectedly (e.g., from state changes like double-tapping to like or adding a comment).
- Race conditions during controller initialization.
- Failed autoplay mechanics when scrolling back and forth.

## The Solution: `didUpdateWidget` and `_handlePlaybackState`

Instead of mutating playback state inside `build()`, components displaying video items must use proper Flutter lifecycle methods.

### 1. Unified `_handlePlaybackState()`

All playback control logic should be moved into a dedicated function `_handlePlaybackState()`. This function evaluates whether the video should play or pause based on its position on screen, whether it is the active page, and the current app state.

### 2. Triggering via `didUpdateWidget`

When scrolling through `PageView`s or updating the active index, Flutter calls `didUpdateWidget` on the active children. This is the optimal place to check if the current widget has become the active page and correctly trigger playback.

```dart
@override
void didUpdateWidget(covariant PreviewShortsVideoWidget oldWidget) {
  super.didUpdateWidget(oldWidget);
  if (oldWidget.currentPageIndex != widget.currentPageIndex) {
    _handlePlaybackState();
  }
}
```

### 3. App Lifecycle Events (`WidgetsBindingObserver`)

If the user backgrounds the app, the video must pause. If they resume, the video should only resume if it is the actively viewed video. To achieve this, the state class must mix in `WidgetsBindingObserver` and implement `didChangeAppLifecycleState`.

```dart
@override
void didChangeAppLifecycleState(AppLifecycleState state) {
  super.didChangeAppLifecycleState(state);
  if (state == AppLifecycleState.resumed) {
    // Only resume if this is the active video
    if (widget.currentPageIndex == widget.index) {
      _videoPlayerController?.play();
    }
  } else if (state == AppLifecycleState.inactive || state == AppLifecycleState.paused) {
    _videoPlayerController?.pause();
  }
}
```

### 4. Cold Start & Route Exceptions

When navigating away from a video feed, controllers usually pause the video via an active route check. However, during a cold start from the splash screen, the route transitions from `/` or `/splash_screen_page`. Stopping the video unconditionally on route change causes immediate autoplay failures on the very first video. 

A route check must explicitly ignore these cold-start routes:

```dart
_videoPlayerController?.addListener(() {
  // Prevent pausing on initial cold-start routing
  if (Get.currentRoute != AppRoutes.splashScreenPage && Get.currentRoute != '/') {
    // handle logic
  }
});
```

### 5. Volume and Mute Synchronization

Mute state is often maintained globally (e.g., in a `ReelsController` via RxBool). The video widget should subscribe to this global state upon initialization (`initState`) and synchronize the video controller's volume property dynamically. Remember to cancel this stream subscription in `dispose()` to prevent memory leaks.

## Playlist Home Page (Inline Autoplay)

For endless scrolling feeds like the Playlist Home Page (`home_page`), videos and image reels with audio must autoplay **inline** without relying on a full-screen `PageView`. This requires a slightly different approach:

### 1. Visibility Detector for Inline Playback

Instead of `didUpdateWidget`, inline autoplay relies on the widget's visibility percentage on the screen. By wrapping the media player in a `VisibilityDetector`, you can trigger playback when the widget is mostly visible and pause when it leaves the viewport.

```dart
VisibilityDetector(
  key: Key('feed_video_${video.id}'),
  onVisibilityChanged: (info) {
    if (info.visibleFraction > 0.6) {
      _videoPlayerController?.play(); // or audioPlayer?.resume()
    } else {
      _videoPlayerController?.pause(); // or audioPlayer?.pause()
    }
  },
  child: // Video Player or Image Reel UI
)
```

### 2. Audio Autoplay for Image Reels

If a `CarouselCard` or `HomeVideoCard` displays an image reel but contains an associated audio track, an `AudioPlayer` should be initialized and attached to the same `VisibilityDetector` logic. This ensures the user hears the reel's audio as they scroll past the images, matching the expected Reels/Shorts experience in an inline feed.

### 3. Eager Disposal for Memory Management

Endless scroll feeds will rapidly consume memory if controllers are kept alive. It is critical to:
- Initialize the `VideoPlayerController` or `AudioPlayer` only when the widget approaches the viewport.
- Eagerly `dispose()` of the controllers when the widget is scrolled significantly out of bounds. 
- Use the overarching `home_view.dart`'s `WidgetsBindingObserver` to universally pause/mute all inline media when the app is backgrounded to prevent phantom audio.
