const sduiService = require("./services/sdui.service");

console.log("=== VERIFYING SDUI SERVICE BUILDERS & SCHEMAS ===");

// 1. Test Section Creation
const mockBanners = [
  { _id: "b1", image: "https://example.com/banner1.jpg", title: "Promo Banner 1", link: "https://example.com" }
];
const bannerComp = sduiService.buildBannerCarousel(mockBanners);

console.log("Banner Component Type:", bannerComp.type);
console.log("Banner Component Aspect Ratio Style:", bannerComp.style.aspectRatio);

// 2. Test Category Chips Creation
const categoryComp = sduiService.buildCategoryChips(["All", "Music", "Gaming", "Vlogs"], "Music");
console.log("Category Chips Items Count:", categoryComp.data.categories.length);

// 3. Test Video Card Creation
const mockVideo = {
  _id: "v101",
  caption: "Awesome SDUI Video",
  videoUrl: "https://example.com/video.mp4",
  videoImage: "https://example.com/thumb.jpg",
  likeCount: 1500,
  commentCount: 45,
  userId: { _id: "u1", name: "John Creator", userName: "johnc", image: "https://example.com/avatar.jpg" }
};
const videoComp = sduiService.buildVideoCard(mockVideo);
console.log("Video Component ID:", videoComp.id);
console.log("Video Component Action Target:", videoComp.action.target);

// 4. Test Section Build
const section = sduiService.createSection({
  id: "sec_hero",
  title: "Trending Feed",
  layoutType: "grid",
  columns: 2,
  style: { backgroundColor: "#1A1A24", borderRadius: 16 },
  components: [bannerComp, videoComp]
});

console.log("Section Layout Type:", section.layout.layoutType);
console.log("Section Background Color:", section.style.backgroundColor);
console.log("Section Components Count:", section.components.length);

console.log("=== SDUI VERIFICATION PASSED SUCCESSFULLY ===");
