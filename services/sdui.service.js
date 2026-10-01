const dayjs = require("dayjs");

// Helper function to calculate human-readable time
function getTimeString(createdAt) {
  if (!createdAt) return "recently";
  const now = dayjs();
  const timeDiff = now.diff(dayjs(createdAt));
  if (timeDiff >= 31536000000) return Math.floor(timeDiff / 31536000000) + " years ago";
  if (timeDiff >= 2592000000) return Math.floor(timeDiff / 2592000000) + " months ago";
  if (timeDiff >= 604800000) return Math.floor(timeDiff / 604800000) + " weeks ago";
  if (timeDiff >= 86400000) return Math.floor(timeDiff / 86400000) + " days ago";
  if (timeDiff >= 3600000) return Math.floor(timeDiff / 3600000) + " hours ago";
  if (timeDiff >= 60000) return Math.floor(timeDiff / 60000) + " minutes ago";
  if (timeDiff >= 1000) return Math.floor(timeDiff / 1000) + " seconds ago";
  return "Just now";
}

// Helper function to format view counts
function getFormattedViewCount(views) {
  const num = parseInt(views) || 0;
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}

const sduiService = {
  /**
   * Helper to build a section structure
   */
  createSection: ({
    id,
    title = "",
    subtitle = "",
    layoutType = "list", // list, grid, carousel, masonry
    columns = 1,
    aspectRatio = null,
    padding = { top: 8, bottom: 8, left: 12, right: 12 },
    itemSpacing = 8,
    style = {},
    components = []
  }) => {
    return {
      id,
      title,
      subtitle,
      layout: {
        layoutType,
        columns,
        aspectRatio,
        padding,
        itemSpacing
      },
      style: {
        backgroundColor: style.backgroundColor || null,
        gradient: style.gradient || null,
        textColor: style.textColor || null,
        subtextColor: style.subtextColor || null,
        borderRadius: style.borderRadius !== undefined ? style.borderRadius : null,
        elevation: style.elevation !== undefined ? style.elevation : null,
        ...style
      },
      components
    };
  },

  /**
   * Helper to build a component structure
   */
  createComponent: ({
    id,
    type,
    data = {},
    style = {},
    action = null
  }) => {
    return {
      id: id || `comp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type,
      data,
      style: {
        backgroundColor: style.backgroundColor || null,
        textColor: style.textColor || null,
        accentColor: style.accentColor || null,
        borderRadius: style.borderRadius !== undefined ? style.borderRadius : null,
        elevation: style.elevation !== undefined ? style.elevation : null,
        badgeText: style.badgeText || null,
        badgeBgColor: style.badgeBgColor || null,
        badgeTextColor: style.badgeTextColor || null,
        aspectRatio: style.aspectRatio || null,
        ...style
      },
      action
    };
  },

  /**
   * Helper to build a server-driven action schema
   */
  createAction: (actionType, target = "", params = {}) => {
    return {
      actionType, // navigate, open_bottom_sheet, play_video, toggle_follow, open_url, toast, share
      target,     // Route name, API endpoint, or target ID
      params      // Parameters payload
    };
  },

  /**
   * Component Builder: Banner Carousel
   */
  buildBannerCarousel: (banners = []) => {
    return sduiService.createComponent({
      id: "banner_carousel_component",
      type: "banner_carousel",
      data: {
        banners: banners.map(b => ({
          id: b._id || b.id,
          image: b.image,
          title: b.title || "",
          subtitle: b.subtitle || "",
          link: b.link || "",
          action: sduiService.createAction("open_url", b.link || "", { title: b.title || "" })
        }))
      },
      style: {
        aspectRatio: 2.5,
        borderRadius: 12,
        elevation: 2
      }
    });
  },

  /**
   * Component Builder: Category Chips
   */
  buildCategoryChips: (categories = [], selectedCategory = "All") => {
    return sduiService.createComponent({
      id: "category_chips_component",
      type: "category_chips",
      data: {
        categories: categories.map(c => ({
          id: c._id || c.id || c,
          name: typeof c === "string" ? c : c.name,
          isSelected: (typeof c === "string" ? c : c.name) === selectedCategory
        })),
        selectedCategory
      },
      style: {
        accentColor: "#FF2C55",
        backgroundColor: "transparent",
        textColor: "#FFFFFF"
      }
    });
  },

  /**
   * Component Builder: Story / Live Avatars Row
   */
  buildStoryAvatarsRow: (liveUsers = []) => {
    return sduiService.createComponent({
      id: "story_avatars_component",
      type: "story_avatars_row",
      data: {
        avatars: liveUsers.map(u => ({
          id: u._id || u.id,
          userId: u.userId?._id || u.userId || u._id,
          name: u.name || u.userName || u.userId?.name || "Creator",
          avatar: u.image || u.userImage || u.userId?.image || "",
          isLive: true,
          liveId: u._id,
          roomChannel: u.channel || u.roomChannel || "",
          action: sduiService.createAction("navigate", "/live_page", { liveUser: u })
        }))
      },
      style: {
        accentColor: "#FF0055",
        badgeText: "LIVE",
        badgeBgColor: "#FF0055",
        badgeTextColor: "#FFFFFF"
      }
    });
  },

  /**
   * Component Builder: Shorts Horizontal Shelf
   */
  buildShortsShelf: (reels = [], title = "Shorts") => {
    return sduiService.createComponent({
      id: "shorts_shelf_component",
      type: "shorts_horizontal_shelf",
      data: {
        title,
        items: reels.map(r => ({
          id: r._id || r.id,
          _id: r._id || r.id,
          caption: r.caption || r.description || "",
          videoUrl: r.videoUrl || r.videoUrlLow || "",
          videoImage: r.videoImage || r.thumbnailUrl || "",
          viewCount: r.viewCount || r.views || 0,
          formattedViewCount: getFormattedViewCount(r.viewCount || r.views),
          likeCount: r.likeCount || r.likes || 0,
          time: getTimeString(r.createdAt),
          userId: r.userId ? {
            _id: r.userId._id || r.userId,
            name: r.userId.name || r.userName || "",
            userName: r.userId.userName || r.userName || "",
            image: r.userId.image || r.userImage || ""
          } : null,
          action: sduiService.createAction("play_video", "/preview_shorts_video_page", { reelId: r._id || r.id, reel: r })
        }))
      },
      style: {
        aspectRatio: 0.6,
        borderRadius: 12,
        badgeText: "SHORTS",
        badgeBgColor: "#FF0000",
        badgeTextColor: "#FFFFFF"
      }
    });
  },

  /**
   * Component Builder: Video Card Post
   */
  buildVideoCard: (video) => {
    return sduiService.createComponent({
      id: `video_${video._id || video.id}`,
      type: "video_card_feed",
      data: {
        id: video._id || video.id,
        _id: video._id || video.id,
        caption: video.caption || video.description || "",
        videoUrl: video.videoUrl || "",
        videoUrlLow: video.videoUrlLow || "",
        videoUrlMedium: video.videoUrlMedium || "",
        videoUrl720p: video.videoUrl720p || "",
        videoImage: video.videoImage || video.thumbnailUrl || "",
        likeCount: video.likeCount || video.totalLikes || 0,
        totalLikes: video.likeCount || video.totalLikes || 0,
        commentCount: video.commentCount || video.totalComments || 0,
        totalComments: video.commentCount || video.totalComments || 0,
        shareCount: video.shareCount || 0,
        viewCount: video.viewCount || 0,
        formattedViewCount: getFormattedViewCount(video.viewCount),
        time: getTimeString(video.createdAt),
        isLike: video.isLike || video.isLiked || false,
        isBookmark: video.isBookmark || false,
        userId: video.userId ? {
          _id: video.userId._id || video.userId,
          name: video.userId.name || video.userName || "User",
          userName: video.userId.userName || video.userName || "",
          image: video.userId.image || video.userImage || "",
          isVerified: video.userId.isVerified || false
        } : null,
        songId: video.songId ? {
          _id: video.songId._id || video.songId,
          title: video.songId.title || "Original Sound",
          singer: video.songId.singer || "",
          image: video.songId.image || ""
        } : null,
        isPlaylist: video.isPlaylist || false,
        playlistId: video.playlistId || null,
        images: video.images || [],
        type: video.type || "video",
        poll: video.poll || null
      },
      style: {
        backgroundColor: "#18181C",
        borderRadius: 12,
        elevation: 1
      },
      action: sduiService.createAction("play_video", "/post_details_page", { videoId: video._id || video.id, video })
    });
  },

  /**
   * Component Builder: Native Ad Card
   */
  buildNativeAdCard: (ad = {}) => {
    return sduiService.createComponent({
      id: `ad_${ad.id || ad._id || Date.now()}`,
      type: "native_ad_card",
      data: {
        id: ad.id || ad._id || "ad_promo",
        title: ad.title || "Sponsored Highlight",
        description: ad.description || "Discover amazing trending content and creator perks now!",
        imageUrl: ad.image || ad.imageUrl || "",
        ctaText: ad.ctaText || "Install / Explore",
        targetUrl: ad.targetUrl || ad.link || ""
      },
      style: {
        backgroundColor: "#1E1E24",
        borderRadius: 12,
        accentColor: "#2563EB",
        badgeText: "SPONSORED",
        badgeBgColor: "#F59E0B",
        badgeTextColor: "#000000"
      },
      action: sduiService.createAction("open_url", ad.targetUrl || "", { adId: ad.id })
    });
  },

  /**
   * Component Builder: User Recommendations Shelf
   */
  buildUserRecommendationShelf: (users = []) => {
    return sduiService.createComponent({
      id: "user_shelf_component",
      type: "user_recommendation_shelf",
      data: {
        title: "Suggested Creators",
        users: users.map(u => ({
          id: u._id || u.id,
          _id: u._id || u.id,
          name: u.name || "Creator",
          userName: u.userName || "",
          userImage: u.image || "",
          isVerified: u.isVerified || false,
          isFollowing: false,
          action: sduiService.createAction("navigate", "/preview_user_profile_page", { userId: u._id || u.id })
        }))
      },
      style: {
        backgroundColor: "#1F1F28",
        borderRadius: 16,
        accentColor: "#FE2C55"
      }
    });
  }
};

module.exports = sduiService;
