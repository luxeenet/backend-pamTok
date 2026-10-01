# Frontend Guide: Shimmer Loading View 

### 🛑 The Problem
Sometimes the UI displays **"No videos found"** (or empty screen) during the gap between the screen opening and the API response arriving. This is typically caused by rendering state lists that initialize empty (`[]`) before the network request updates them.

### ✅ The Fix: Shimmer Loading State State
Whenever initiating an API request (such as fetching the video feed), use a distinct **Loading state flag** (e.g., `isLoading = true`). 

**Condition Layering:**
```dart
if (isLoading) {
  return const VideoShimmerLayout(); // Show loading shimmer
} else if (videoList.isEmpty) {
  return const EmptyStateWidget(message: "No videos found"); // Show empty only after fully loaded
} else {
  return VideoFeedWidget(videos: videoList); // Render actual media
}
```

---

## 🛠️ Implementation using Flutter

### 1. Install Dependencies
Ensure you have the `shimmer` package added to your `pubspec.yaml`:
```yaml
dependencies:
  shimmer: ^3.0.0
```

### 2. Create the Shimmer Placeholder Widget
Create a generic skeleton placeholder overlay for each video slot:

```dart
import 'package:flutter/material.dart';
import 'package:shimmer/shimmer.dart';

class VideoShimmerLayout extends StatelessWidget {
  const VideoShimmerLayout({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Shimmer.fromColors(
      baseColor: Colors.grey[800]!,
      highlightColor: Colors.grey[700]!,
      child: PageView.builder(
        scrollDirection: Axis.vertical,
        itemCount: 3, // Skeleton count
        itemBuilder: (context, index) {
          return Container(
            color: Colors.black,
            child: Stack(
              children: [
                // Right-side SideBar shimmer (Like, Comment, Share buttons)
                Positioned(
                  bottom: 100,
                  right: 15,
                  child: Column(
                    children: List.generate(4, (index) => _buildCircleShimmer()),
                  ),
                ),
                // Bottom Info shimmer (Name, Caption)
                Positioned(
                  bottom: 40,
                  left: 15,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _buildLineShimmer(width: 120),
                      const SizedBox(height: 8),
                      _buildLineShimmer(width: 200),
                      const SizedBox(height: 5),
                      _buildLineShimmer(width: 150),
                    ],
                  ),
                )
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildCircleShimmer() {
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: Container(
        width: 45,
        height: 45,
        decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
      ),
    );
  }

  Widget _buildLineShimmer({required double width}) {
    return Container(
      width: width,
      height: 15,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(4),
      ),
    );
  }
}
```

---

### 3. State Controller Management (Integration)
Setup the screen to track the fetch sequence.

```dart
class VideoFeedController extends GetxController { // Example using GetX
  var videoList = <Video>[].obs;
  var isLoading = true.obs; // Defaults to true when Controller is created!

  @override
  void onInit() {
    super.onInit();
    fetchVideos();
  }

  Future<void> fetchVideos() async {
    try {
      isLoading.value = true; // Trigger shimmer
      
      var response = await apiService.getVideos(); // Hit /getAllVideos
      
      if (response != null && response.data != null) {
        videoList.assignAll(response.data);
      }
    } catch (e) {
      print("Error fetching videos: $e");
    } finally {
      isLoading.value = false; // Turn off shimmer, swap to list widget
    }
  }
}
```

By initializing `isLoading = true`, the `VideoShimmerLayout` will match state perfectly, delivering a polished user experience with no premature empty screen states.
