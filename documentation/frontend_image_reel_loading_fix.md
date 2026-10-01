# Frontend Troubleshooting: Fixing Infinite Loading on Image Reels

If your application shows a persistent loading spinner (Infinite Loading) for items with `type: "image_carousel"`, it is likely because the code is waiting for a video controller to initialize.

---

## 1. The Root Cause
Most Reels players are built around a `VideoPlayerController`. When a reel is loaded, the app usually executes logic similar to this:

```dart
// ❌ INCORRECT: This will hang forever if there is no videoUrl
if (reel.type == "video") {
  _controller = VideoPlayerController.network(reel.videoUrl);
} else {
  // If it's an image_carousel, videoUrl is EMPTY.
  // If the app still tries to initialize a controller with an empty string,
  // or waits for 'isLoading' to be set by a video-only listener, it will hang.
}

await _controller.initialize(); 
setState(() => isLoading = false); // This line is never reached for images!
```

---

## 2. The Fix: Conditional Loading Logic

You must branch your loading logic based on the `type` field **BEFORE** touching any video controllers.

### A. Update State Management
In your `ReelItem` or `ReelsWidget` state:

```dart
void initializeReel() async {
  if (widget.reel.type == "image_carousel") {
    // 1. FOR IMAGES: Skip video initialization entirely
    debugPrint("Initializing Image Carousel - Bypassing Video Player");
    
    setState(() {
      _isVdeoMode = false;
      isLoading = false; // ✅ Resolve loading state immediately
    });
    
    // Optional: Start playing audio if present
    if (widget.reel.songId != null || widget.reel.originalVideoId != null) {
       _audioController.play();
    }
  } else {
    // 2. FOR VIDEOS: Standard initialization
    _videoController = VideoPlayerController.network(widget.reel.videoUrl);
    await _videoController.initialize();
    setState(() {
      _isVdeoMode = true;
      isLoading = false;
    });
  }
}
```

---

## 3. The Fix: UI Rendering

Ensure your `build` method handles the null/empty video controller safely.

```dart
Widget build(BuildContext context) {
  if (isLoading) {
    return Center(child: CircularProgressIndicator());
  }

  return Stack(
    children: [
      // PLAYER LAYER
      widget.reel.type == "image_carousel"
          ? ImageCarouselWidget(images: widget.reel.images) // ✅ Render Carousel
          : VideoPlayer(_videoController),               // ✅ Render Video

      // UI OVERLAYS (Sidebar, Caption, etc.)
      ReelOverlayUI(reel: widget.reel),
    ],
  );
}
```

---

## 4. Checklist for Feed & Preview

### Feed Screen
- [ ] Check if `videoUrl` is being used as a "truthy" value for loading. For `image_carousel`, `videoUrl` is **always empty**. Use `type == "image_carousel"` instead.
- [ ] Ensure the `PageView` or `Carousel` for images is initialized without waiting for any `Future` related to video.

### Preview / Grid Screen
- [ ] Ensure the thumbnail uses `videoImage`.
- [ ] If the preview screen also tries to "auto-play" a snippet, ensure it handles the `image_carousel` type by just showing the static thumbnail or a simple fade-in of the first image.

---

## 5. Backend Data Reference
For a carousel, the backend sends:
- `type`: `"image_carousel"`
- `videoUrl`: `""` (Empty String)
- `images`: `["url1", "url2", ...]`.

> [!TIP]
> If you are using a global `VideoControllerPool`, make sure you don't attempt to "reserve" a controller for an image reel, as this will consume resources and likely cause an error in the controller initialization.
