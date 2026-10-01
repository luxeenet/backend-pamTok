# 🎁 Frontend Integration Guide - Live Gift Animation

This guide outlines how to implement the **Live Gift Ribbon/Capsule** animation that slides smooth down-to-up on the live streaming overlay screen.

---

## 🔌 1. Socket.io Event: `gift`

When a viewer sends a gift, the backend broadcasts a consolidated dictionary to all participants in the stream layout room instantly.

### **Broadcast Event Node**: `gift`

#### **Response Data Structure:**
```json
{
  "giftData": {
    "senderUserId": "65c3b1e2e4b0c12a3d4e5f6u",
    "receiverUserId": "65c3b1e2e4b0c12a3d4e5f6h",
    "giftId": "65c3b1e2e4b0c12a3d4e5f6g",
    "coin": 50,
    "liveHistoryId": "65c3b1e2e4b0c12a3d4e5f6k",
    "giftName": "Crown",          // ⚠️ Tip: Send these fields in Emit
    "giftImage": "https://..."   // ⚠️ Tip: Send these fields in Emit
  },
  "senderUser": {
    "_id": "65c3b1e2e4b0c12a3d4e5f6u",
    "name": "Alex Rider",
    "image": "https://cdn.example.com/profiles/avatar.jpg"
  },
  "receiverUser": { ... }
}
```

> [!IMPORTANT]
> **Payload optimization**: To avoid lookup delays, make sure the sending client binds `"giftName"` and `"giftImage"` attributes inside the initial `.emit('gift', data)` dictionary payload directly downstream safely.

---

## 🎨 2. Visual Design Specs (Overlay)

To ensure high-retention aesthetic alignment (TikTok/Bigo style):

| Attribute | Specification Details |
| :--- | :--- |
| **Backdrop** | `LinearGradient` (Accent Pink `0.2` to Gold `0.1`) with `BackdropFilter` `blur(12px)` for capsule depth. |
| **Ribbon Shape** | Box Capsule (`BorderRadius: 40px` fully rounded), thin standard transparent white border outline securely. |
| **Positioning** | Fixed `Bottom: 20%`, `Left: 5%` layout index layer node hierarchy structure. |
| **Icon Bounce** | Use an `ElasticOut` scale multiplier trigger floating slightly offset overlap edge node recursively. |

---

## 🛠️ 3. Flutter (Dart) Implementation Workflow

Since gift streams are highly recursive, utilize Flutter’s `Overlay` / `OverlayEntry` setup OR an `AnimatedList` container for seamless stacking support index grids.

### **A. Component Structure (Widget Capsule)**

```dart
import 'dart:ui';
import 'package:flutter/material.dart';

class LiveGiftOverlayWidget extends StatefulWidget {
  final String senderName;
  final String senderImage;
  final String giftName;
  final String giftImage;
  final int coins;

  const LiveGiftOverlayWidget({
    Key? key,
    required this.senderName,
    required this.senderImage,
    required this.giftName,
    required this.giftImage,
    required this.coins,
  }) : super(key: key);

  @override
  State<LiveGiftOverlayWidget> createState() => _LiveGiftOverlayWidgetState();
}

class _LiveGiftOverlayWidgetState extends State<LiveGiftOverlayWidget> with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<Offset> _slideAnimation;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    );

    // 🏎️ Smooth Slide Up
    _slideAnimation = Tween<Offset>(
      begin: const Offset(0.0, 1.5), // Start slightly below screen
      end: const Offset(0.0, 0.0),   // Final rest position
    ).animate(CurvedAnimation(parent: _controller, curve: Curves.elasticOut));

    _scaleAnimation = Tween<double>(begin: 0.8, end: 1.0).animate(
      CurvedAnimation(parent: _controller, curve: Curves.backOut),
    );

    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SlideTransition(
      position: _slideAnimation,
      child: ScaleTransition(
        scale: _scaleAnimation,
        child: Container(
          width: 320,
          margin: const EdgeInsets.only(bottom: 12, left: 16),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(40),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
              child: Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Colors.pink.withOpacity(0.25),
                      Colors.amber.withOpacity(0.15),
                    ],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(40),
                  border: Border.all(color: Colors.white.withOpacity(0.2), width: 1),
                ),
                child: Row(
                  children: [
                    // 👤 User Avatar
                    CircleAvatar(
                      radius: 22,
                      backgroundImage: NetworkImage(widget.senderImage),
                    ),
                    const SizedBox(width: 10),
                    // 📝 Content
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            widget.senderName,
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Row(
                            children: [
                              Text(
                                "sent ${widget.giftName}",
                                style: TextStyle(color: Colors.white.withOpacity(0.85), fontSize: 11),
                              ),
                              const SizedBox(width: 4),
                              Text(
                                "(${widget.coins} 🪙)",
                                style: const TextStyle(color: Colors.amberAccent, fontWeight: FontWeight.w900, fontSize: 11),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 10),
                    // 🎁 Gift Icon (Offset overlap)
                    Image.network(
                      widget.giftImage,
                      width: 45,
                      height: 45,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
```

---

### **B. Usage (Triggering Overlay queue)**

To allow cascading multiple gifts seamlessly utilizing node management:

```dart
// inside State class layout
void showGiftAnimation(GiftEvent event) {
  final overlay = Overlay.of(context);
  late OverlayEntry entry;

  entry = OverlayEntry(
    builder: (context) => Positioned(
      bottom: MediaQuery.of(context).size.height * 0.25, // Above standard layout bar
      left: 10,
      child: LiveGiftOverlayWidget(
        senderName: event.senderName,
        senderImage: event.senderImage,
        giftName: event.giftName,
        giftImage: event.giftImage,
        coins: event.coins,
      ),
    ),
  );

  overlay.insert(entry);

  // Auto-Dismiss after 4 seconds
  Future.delayed(const Duration(seconds: 4), () {
    entry.remove();
  });
}
```

> [!TIP]
> For heavy crowds (multiple viewers sending at once), consider piping events to a `StreamController` list that locks index bounds securely or renders into a persistent layout index track node overlay.
