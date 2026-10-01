# Architecture & Integration Guide: YouTube-Style UI Shift

This guide outlines how to refactor the frontend codebase (located at `live/live/shortie`) to adopt a YouTube-style layout for the discovery Home screen and the Bottom Navigation Bar, while strictly retaining the existing application brand color schemes (`AppColor.primary`, gradient tokens, and dark theme definitions).

---

## 1. UI Specifications & Wireframe Comparison

### Old Layout (Floating Liquid UI)
* **Home Feed**: Unified feed cards displaying live streams, ads, carousel posts, videos, and playlists using custom cards with modern glassmorphism.
* **Bottom Bar**: Floating glassy capsule centered at the bottom, occupying less vertical space, with a detached Profile Icon on the right-hand corner.

### New Layout (YouTube-Style Structured UI)
* **Top Navigation Bar**: Left-aligned brand logo ("PamTok") and right-aligned action icons (Cast, Notifications, Search, Profile Avatar).
* **Horizontal Categories Bar**: Explore compass button followed by scrolling tag chips ("All", "Mixes", "Music", "Graphics", etc.).
* **Home Feed Cards**: Large full-width `16:9` video thumbnails. Underneath, a clean row containing the Channel Avatar (left), Video Caption & Metadata (center), and a 3-dots option icon (right).
* **Horizontal "Shorts Shelf"**: A dedicated vertical grid widget labeled **Shorts BETA** with a horizontal scrolling feed of `9:16` vertical video cards.
* **Bottom Bar**: Solid background 5-column navigation layout. Each column stacks the Icon on top and a small bold Text Label below. A larger circular plus button (+) is positioned precisely in the center.

---

## 2. Horizontal Categories & tags Bar

To implement the horizontal scrolling chips underneath the top bar, add a dedicated widget in `lib/pages/home_page/view/home_view.dart`.

```dart
Widget _buildCategoryBar(HomeController controller) {
  return Container(
    height: 48,
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: ListView(
      scrollDirection: Axis.horizontal,
      children: [
        const SizedBox(width: 15),
        // 1. Explore compass button
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          decoration: BoxDecoration(
            color: AppColor.glassBg.withOpacity(0.05),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: AppColor.glassBorder.withOpacity(0.1)),
          ),
          child: Row(
            children: [
              Icon(Icons.explore_outlined, color: AppColor.white, size: 18),
              const SizedBox(width: 6),
              Text(
                "Explore",
                style: AppFontStyle.styleW700(AppColor.white, 13),
              ),
            ],
          ),
        ),
        const SizedBox(width: 10),
        VerticalDivider(color: AppColor.glassBorder.withOpacity(0.2), width: 1, indent: 4, endIndent: 4),
        const SizedBox(width: 10),
        // 2. Scrolling Tags (dynamic chips)
        ...controller.categories.map((category) {
          final isSelected = controller.selectedCategory == category;
          return Padding(
            padding: const EdgeInsets.only(right: 8.0),
            child: GestureDetector(
              onTap: () => controller.onSelectCategory(category),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                decoration: BoxDecoration(
                  color: isSelected ? AppColor.primary : AppColor.glassBg.withOpacity(0.08),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: isSelected ? AppColor.primary : AppColor.glassBorder.withOpacity(0.15),
                  ),
                ),
                child: Text(
                  category,
                  style: AppFontStyle.styleW700(
                    isSelected ? AppColor.white : AppColor.colorGreyDarkText,
                    13,
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ],
    ),
  );
}
```

---

## 3. YouTube-Style Home Video Card

Refactor the `HomeVideoCard` inside `lib/pages/home_page/widget/home_widget.dart` to implement a traditional YouTube card.

```dart
class HomeVideoCard extends StatelessWidget {
  final Data data;
  final VoidCallback onTap;

  const HomeVideoCard({super.key, required this.data, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        color: AppColor.transparent, // Ensures clicks register
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 1. 16:9 Thumbnail Aspect Ratio
            AspectRatio(
              aspectRatio: 16 / 9,
              child: Stack(
                children: [
                  Positioned.fill(
                    child: Image.network(
                      Api.getMediaUrl(data.videoImage),
                      fit: BoxFit.cover,
                      errorBuilder: (context, err, stack) => Container(color: AppColor.shimmer),
                    ),
                  ),
                  // Bottom Right Video Duration Overlay
                  Positioned(
                    bottom: 10,
                    right: 10,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                      decoration: BoxDecoration(
                        color: Colors.black.withOpacity(0.75),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        data.videoDuration ?? "0:00",
                        style: AppFontStyle.styleW700(Colors.white, 10),
                      ),
                    ),
                  ),
                  // Premium Coin Badge Overlay (Monetization status)
                  if (data.isLocked == true)
                    Positioned(
                      top: 10,
                      right: 10,
                      child: CoinBadge(coins: data.coins ?? 0),
                    ),
                ],
              ),
            ),
            
            // 2. Channel & Meta Details Row
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Channel Avatar (Left)
                  CircleAvatar(
                    radius: 18,
                    backgroundImage: NetworkImage(Api.getMediaUrl(data.userImage)),
                    backgroundColor: AppColor.shimmer,
                  ),
                  const SizedBox(width: 12),
                  // Video Details Column (Center)
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          data.caption ?? "Untitled Video",
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: AppFontStyle.styleW700(AppColor.colorGreyDarkText, 14),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          "${data.userName ?? 'Anonymous'} • ${data.formattedViewCount} views • ${data.time ?? 'recently'}",
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppFontStyle.styleW500(AppColor.coloGreyText, 11),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  // 3-Dots Menu Button (Right)
                  IconButton(
                    icon: Icon(Icons.more_vert_rounded, color: AppColor.colorIconGrey, size: 20),
                    onPressed: () {
                      // Trigger video options sheet (Share, Report, Save to Playlist)
                    },
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
```

---

## 4. Horizontal "Shorts / Reels" Shelf

In corporate apps, vertical short-form reels can be showcased on the Home page in a **Shorts Shelf** just like YouTube's dynamic feed layouts.

```dart
class ShortsShelfWidget extends StatelessWidget {
  final List<Data> reels;
  final Function(Data) onReelTap;

  const ShortsShelfWidget({super.key, required this.reels, required this.onReelTap});

  @override
  Widget build(BuildContext context) {
    if (reels.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Title Bar with YouTube-style icon
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 15.0, vertical: 12),
          child: Row(
            children: [
              Image.asset(
                AppAsset.icReels, // Use current reels red icon
                height: 22,
                width: 22,
                color: Colors.red, // Adjust dynamically
              ),
              const SizedBox(width: 8),
              Text(
                "Shorts",
                style: AppFontStyle.styleW900(AppColor.colorGreyDarkText, 18),
              ),
              const SizedBox(width: 4),
              Text(
                "BETA",
                style: AppFontStyle.styleW600(AppColor.coloGreyText, 9),
              ),
            ],
          ),
        ),
        
        // Horizontal list of cards
        SizedBox(
          height: 270,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.only(left: 15, right: 5),
            itemCount: reels.length,
            itemBuilder: (context, index) {
              final reel = reels[index];
              return Container(
                width: 140,
                margin: const EdgeInsets.only(right: 10),
                child: GestureDetector(
                  onTap: () => onReelTap(reel),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: Stack(
                      children: [
                        // Vertical Thumbnail (9:16)
                        Positioned.fill(
                          child: Image.network(
                            Api.getMediaUrl(reel.videoImage),
                            fit: BoxFit.cover,
                          ),
                        ),
                        
                        // Transparent black overlay at the bottom for readability
                        Positioned.fill(
                          child: Container(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                colors: [Colors.black.withOpacity(0.8), Colors.transparent],
                                begin: Alignment.bottomCenter,
                                end: Alignment.topCenter,
                                stops: const [0.0, 0.5],
                              ),
                            ),
                          ),
                        ),
                        
                        // Top Right Option Overlay
                        Positioned(
                          top: 4,
                          right: 4,
                          child: GestureDetector(
                            onTap: () {
                              // Options for specific short card
                            },
                            child: const CircleAvatar(
                              radius: 12,
                              backgroundColor: Colors.black38,
                              child: Icon(Icons.more_vert, color: Colors.white, size: 14),
                            ),
                          ),
                        ),
                        
                        // Captions and Views Text Overlay
                        Positioned(
                          bottom: 10,
                          left: 10,
                          right: 10,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                reel.caption ?? "",
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: AppFontStyle.styleW700(Colors.white, 11),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                "${reel.formattedViewCount} views",
                                style: AppFontStyle.styleW600(Colors.white70, 9),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 12),
        Divider(color: AppColor.glassBorder.withOpacity(0.15), thickness: 4),
      ],
    );
  }
}
```

---

## 5. Bottom Navigation Bar Redesign

Modify `BottomBarUi` inside `lib/pages/bottom_bar_page/widget/bottom_bar_widget.dart` to support solid color configurations, exact stacked alignment, and 5 separate labeled tabs.

### 5-Tab Navigation Logic
* **Index 0**: Home (`HomeView`)
* **Index 1**: Shorts (`ReelsView`)
* **Index 2**: Creator Panel / Plus Dialog (`+`)
* **Index 3**: Inbox / Messages (`MessageView`)
* **Index 4**: Profile / Library (`ProfileView`)

### Updated `BottomBarUi` Code

```dart
class BottomBarUi extends StatelessWidget {
  const BottomBarUi({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return GetBuilder<BottomBarController>(
      id: "onChangeBottomBar",
      builder: (logic) {
        return Container(
          height: 60,
          decoration: BoxDecoration(
            color: AppColor.white, // Strictly retaining theme-based white or dark scaffold
            border: Border(
              top: BorderSide(color: AppColor.glassBorder.withOpacity(0.1), width: 0.5),
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: <Widget>[
              // Tab 1: Home
              _BottomTabItem(
                iconData: logic.selectedTabIndex == 0 ? Icons.home_rounded : Icons.home_outlined,
                label: "Home",
                isSelected: logic.selectedTabIndex == 0,
                callback: () => logic.onChangeBottomBar(0),
              ),
              // Tab 2: Shorts (Reels)
              _BottomTabItem(
                iconData: logic.selectedTabIndex == 1 ? Icons.slow_motion_video_rounded : Icons.slow_motion_video_outlined,
                label: "Shorts",
                isSelected: logic.selectedTabIndex == 1,
                callback: () => logic.onChangeBottomBar(1),
              ),
              // Tab 3: Centered Creator Button (+)
              Expanded(
                child: GestureDetector(
                  onTap: () {
                    if (Database.loginUserId.isEmpty) {
                      LoginPromptBottomSheet.show();
                    } else {
                      VideoPickerBottomSheetUi.show(context: context);
                    }
                  },
                  child: Container(
                    color: AppColor.transparent,
                    child: const Center(
                      child: Icon(
                        Icons.add_circle_outline_rounded,
                        size: 40,
                        color: AppColor.colorGreyDarkText,
                      ),
                    ),
                  ),
                ),
              ),
              // Tab 4: Messages / Subscription
              GetBuilder<BadgeController>(
                id: "onUpdateBadgeCounts",
                builder: (badgeController) => _BottomTabItem(
                  iconData: logic.selectedTabIndex == 2 ? Icons.chat_bubble_rounded : Icons.chat_bubble_outline_rounded,
                  label: "Chat",
                  isSelected: logic.selectedTabIndex == 2,
                  badgeCount: badgeController.totalBadgeCount,
                  callback: () => logic.onChangeBottomBar(2),
                ),
              ),
              // Tab 5: Profile / Library
              _BottomTabItem(
                iconData: logic.selectedTabIndex == 3 ? Icons.person_rounded : Icons.person_outline_rounded,
                label: "Profile",
                isSelected: logic.selectedTabIndex == 3,
                callback: () => logic.onChangeBottomBar(3),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _BottomTabItem extends StatelessWidget {
  final IconData iconData;
  final String label;
  final bool isSelected;
  final VoidCallback callback;
  final int badgeCount;

  const _BottomTabItem({
    required this.iconData,
    required this.label,
    required this.isSelected,
    required this.callback,
    this.badgeCount = 0,
  });

  @override
  Widget build(BuildContext context) {
    final activeColor = AppColor.primary; // Preserve neon branding highlight
    final inactiveColor = AppColor.colorIconGrey;

    return Expanded(
      child: GestureDetector(
        onTap: callback,
        behavior: HitTestBehavior.opaque,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Stack(
              alignment: Alignment.topRight,
              children: [
                Padding(
                  padding: const EdgeInsets.only(bottom: 2.0),
                  child: Icon(
                    iconData,
                    color: isSelected ? activeColor : inactiveColor,
                    size: 24,
                  ),
                ),
                if (badgeCount > 0)
                  Positioned(
                    right: -2,
                    top: -2,
                    child: Container(
                      padding: const EdgeInsets.all(3),
                      decoration: const BoxDecoration(
                        color: Colors.red,
                        shape: BoxShape.circle,
                      ),
                      constraints: const BoxConstraints(minWidth: 14, minHeight: 14),
                      child: Text(
                        badgeCount > 99 ? "99+" : badgeCount.toString(),
                        style: AppFontStyle.styleW700(Colors.white, 7),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
              ],
            ),
            Text(
              label,
              style: AppFontStyle.styleW700(
                isSelected ? activeColor : inactiveColor,
                9,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
```

---

## 6. Backend API References & Integration

The Home feed items are fetched using unified discovery APIs. To map the Category bar and the Shorts shelf, connect the following endpoints:

| Component | UI Action | Backend API Target | Query Parameters |
| :--- | :--- | :--- | :--- |
| **All Categories** | Load Default Feed | `GET /client/video/getAllVideos` | `userId=<id>&start=0&limit=10&isPlaylist=true` |
| **Filtered Chips** | Tap Category Chip | `GET /client/video/getAllVideos` | `userId=<id>&type=<category_slug>&start=0&limit=10` |
| **Shorts Shelf** | Horizontal list layout | Filter local data stream or call: | `isReel: true` on feed payload or extract objects from feed list. |
| **Reels Feed** | Tap Short/Reel Card | `GET /client/video/getAllVideos` | `userId=<id>&isPlaylist=false&videoId=<selected_id>` |
| **Monetization** | Purchase Lock Content | `POST /client/playlist/purchaseVideo` | Body: `{ userId: "<id>", videoId: "<id>" }` |
| **Playlist Details** | Load Playlist Stack | `GET /client/playlist/details` | Query: `?playlistId=<id>&userId=<id>` |

### Logic Mapping inside `HomeController` (`lib/pages/home_page/controller/home_controller.dart`):

1. **Category Mapping**:
   When fetching feed data, dynamically register active category tags returned by backend metadata (e.g., tags related to video genres).
2. **Reel Partitioning**:
   Filter response items where `item.feedType == FeedType.video` and `item.reel.isReel == true`. Slice the top 5–10 items and pass them to `ShortsShelfWidget` inside the Home page `ListView`.

---

## 7. Frontend Flutter Refactoring Checklist

Developers should modify the following files in the `live/live/shortie` folder to complete the layout shift:

### Step 1: Replace Custom Float with Immersive Shell
* **File**: [bottom_bar_view.dart](file:///c:/Users/news/live/live/shortie/lib/pages/bottom_bar_page/view/bottom_bar_view.dart)
* **Refactor**: Remove floating `Stack` configurations that separate the profile button. Simplify `Scaffold` to contain a standardized `bottomNavigationBar: const BottomBarUi()`.

### Step 2: Implement Solid Tab Structure
* **File**: [bottom_bar_widget.dart](file:///c:/Users/news/live/live/shortie/lib/pages/bottom_bar_page/widget/bottom_bar_widget.dart)
* **Refactor**: Rewrite `BottomBarUi` using the code block provided in Section 5. Ensure `AppColor.white` or theme-based scaffold background color fits appropriately without overlapping transparent layers.

### Step 3: Manage Navigation Routing
* **File**: [bottom_bar_controller.dart](file:///c:/Users/news/live/live/shortie/lib/pages/bottom_bar_page/controller/bottom_bar_controller.dart)
* **Refactor**: Ensure the `bottomBarPages` array maps precisely:
  ```dart
  List bottomBarPages = [
    const HomeView(),    // Index 0
    const ReelsView(),   // Index 1
    const MessageView(), // Index 2
    const ProfileView(), // Index 3
  ];
  ```

### Step 4: Inject Tags Bar & Shorts Shelf into Home
* **File**: [home_view.dart](file:///c:/Users/news/live/live/shortie/lib/pages/home_page/view/home_view.dart)
* **Refactor**: Incorporate `_buildCategoryBar` at the top of the feed layout. Add `ShortsShelfWidget` into the `ListView.separated` sequence as a custom feed list item.

### Step 5: Replace Full-Width Custom Cards with 16:9 layouts
* **File**: [home_widget.dart](file:///c:/Users/news/live/live/shortie/lib/pages/home_page/widget/home_widget.dart)
* **Refactor**: Implement `HomeVideoCard` with a strict `16 / 9` forced aspect ratio. Align channel avatars and 3-dots menus horizontally as specified in Section 3.
