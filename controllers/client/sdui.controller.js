const Banner = require("../../models/banner.model");
const Video = require("../../models/video.model");
const LiveUser = require("../../models/liveUser.model");
const User = require("../../models/user.model");
const InterestCategory = require("../../models/interestCategory.model");
const sduiService = require("../../services/sdui.service");

exports.getFeed = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const category = req.query.category || "All";
    const userId = req.query.userId || req.user?._id || null;

    const sections = [];

    // 1. First Page Header Components (Banners, Live Stories)
    if (page === 1) {
      // Banners
      const banners = await Banner.find({ status: true }).sort({ createdAt: -1 }).limit(5);
      if (banners.length > 0) {
        sections.push(sduiService.createSection({
          id: "section_banners",
          layoutType: "carousel",
          padding: { top: 8, bottom: 8, left: 12, right: 12 },
          components: [sduiService.buildBannerCarousel(banners)]
        }));
      }

      // Live Users / Creator Stories
      const liveUsers = await LiveUser.find({ isLive: true })
        .populate("userId", "name userName image")
        .limit(10);
      if (liveUsers.length > 0) {
        sections.push(sduiService.createSection({
          id: "section_live_stories",
          title: "Live Channels",
          layoutType: "carousel",
          padding: { top: 8, bottom: 12, left: 12, right: 12 },
          components: [sduiService.buildStoryAvatarsRow(liveUsers)]
        }));
      }
    }

    // 2. Fetch Videos for the main feed
    const videoQuery = {
      isBanned: false,
      isProcessing: false,
      showInFeed: { $ne: false },
      isReel: false
    };

    if (category && category !== "All") {
      const catObj = await InterestCategory.findOne({ name: category });
      if (catObj) {
        videoQuery.categoryId = catObj._id;
      }
    }

    const totalVideos = await Video.countDocuments(videoQuery);
    const videos = await Video.find(videoQuery)
      .populate("userId", "name userName image isVerified")
      .populate("songId", "title singer")
      .populate("playlistId")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    // 3. Process Video Cards and Interleave Shorts Shelf & Recommendations
    const videoComponents = [];
    for (let i = 0; i < videos.length; i++) {
      const video = videos[i];
      videoComponents.push(sduiService.buildVideoCard(video));

      // After 3rd video on Page 1, insert Shorts Shelf
      if (page === 1 && i === 2) {
        const reels = await Video.find({ isBanned: false, isProcessing: false, isReel: true })
          .populate("userId", "name userName image")
          .sort({ viewCount: -1 })
          .limit(8);

        if (reels.length > 0) {
          sections.push(sduiService.createSection({
            id: "section_main_videos_part1",
            layoutType: "list",
            padding: { top: 0, bottom: 4, left: 0, right: 0 },
            components: [...videoComponents]
          }));
          videoComponents.length = 0; // Clear processed items

          sections.push(sduiService.createSection({
            id: "section_shorts_shelf",
            title: "Shorts & Reels",
            layoutType: "carousel",
            aspectRatio: 0.6,
            padding: { top: 8, bottom: 8, left: 12, right: 12 },
            style: {
              backgroundColor: "#121217",
              borderRadius: 12
            },
            components: [sduiService.buildShortsShelf(reels, "Trending Shorts")]
          }));
        }
      }

      // After 5th video on Page 1, insert User Recommendations
      if (page === 1 && i === 4) {
        const recommendedUsers = await User.find({ isBlock: false })
          .select("name userName image isVerified")
          .limit(6);

        if (recommendedUsers.length > 0) {
          if (videoComponents.length > 0) {
            sections.push(sduiService.createSection({
              id: `section_main_videos_part2`,
              layoutType: "list",
              padding: { top: 0, bottom: 4, left: 0, right: 0 },
              components: [...videoComponents]
            }));
            videoComponents.length = 0;
          }

          sections.push(sduiService.createSection({
            id: "section_suggested_creators",
            layoutType: "list",
            padding: { top: 8, bottom: 8, left: 12, right: 12 },
            components: [sduiService.buildUserRecommendationShelf(recommendedUsers)]
          }));
        }
      }
    }

    // Remaining Video Feed Section
    if (videoComponents.length > 0) {
      sections.push(sduiService.createSection({
        id: `section_main_videos_p${page}`,
        layoutType: "list",
        padding: { top: 0, bottom: 4, left: 0, right: 0 },
        components: videoComponents
      }));
    }

    // 4. Return Response
    const hasMore = (page * limit) < totalVideos;
    return res.status(200).json({
      status: true,
      message: "SDUI Feed retrieved successfully",
      data: {
        page,
        limit,
        hasMore,
        nextCursor: hasMore ? page + 1 : null,
        screenConfig: {
          title: "Home Feed",
          backgroundColor: "#0F0F12",
          textColor: "#FFFFFF",
          refreshEnabled: true
        },
        sections
      }
    });

  } catch (error) {
    console.error("Error in getFeed SDUI controller:", error);
    return res.status(500).json({
      status: false,
      message: "Failed to fetch SDUI feed",
      error: error.message
    });
  }
};

const genericSduiService = require("../../services/generic_sdui.service");

exports.getScreen = async (req, res) => {
  try {
    const { screenId } = req.params;
    
    let sections = [];
    let title = "Screen";

    if (screenId === "profile_settings") {
      title = "Profile Settings";
      sections = [
        sduiService.createSection({
          id: "sec_settings_list",
          title: "Account Settings",
          layoutType: "list",
          components: [
            genericSduiService.container(
              genericSduiService.row([
                genericSduiService.text("Edit Profile Info", { fontSize: 16, fontWeight: "bold" }),
                genericSduiService.spacer(),
                genericSduiService.text(">", { color: "#8E8E93" })
              ], {}, { mainAxisAlignment: "spaceBetween" }),
              { padding: [16, 12, 16, 12], backgroundColor: "#1E1E24", borderRadius: 8 },
              { action: sduiService.createAction("navigate", "/edit_profile") }
            ),
            genericSduiService.sizedBox(0, 10),
            genericSduiService.container(
              genericSduiService.row([
                genericSduiService.text("Wallet & Balance", { fontSize: 16, fontWeight: "bold" }),
                genericSduiService.spacer(),
                genericSduiService.text(">", { color: "#8E8E93" })
              ], {}, { mainAxisAlignment: "spaceBetween" }),
              { padding: [16, 12, 16, 12], backgroundColor: "#1E1E24", borderRadius: 8 },
              { action: sduiService.createAction("navigate", "/my_wallet_page") }
            ),
            genericSduiService.sizedBox(0, 10),
            genericSduiService.container(
              genericSduiService.row([
                genericSduiService.text("Privacy Policy", { fontSize: 16, fontWeight: "bold" }),
                genericSduiService.spacer(),
                genericSduiService.text(">", { color: "#8E8E93" })
              ], {}, { mainAxisAlignment: "spaceBetween" }),
              { padding: [16, 12, 16, 12], backgroundColor: "#1E1E24", borderRadius: 8 },
              { action: sduiService.createAction("navigate", "/privacy_policy_page") }
            )
          ]
        })
      ];
    } else {
      title = screenId.replace("_", " ").toUpperCase();
    }

    return res.status(200).json({
      status: true,
      message: `Screen config for ${screenId}`,
      data: {
        screenId,
        screenConfig: {
          title,
          backgroundColor: "#0F0F12",
          textColor: "#FFFFFF"
        },
        sections
      }
    });
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

exports.handleAction = async (req, res) => {
  try {
    const { actionType, target, params } = req.body;
    console.log(`[SDUI Action Received] Type: ${actionType}, Target: ${target}`, params);
    return res.status(200).json({
      status: true,
      message: "Action processed successfully",
      result: { actionType, target, success: true }
    });
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};
