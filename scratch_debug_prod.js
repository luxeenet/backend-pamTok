const https = require("https");

const options = {
  hostname: "realapi.pamtok.com",
  path: "/client/video/videosOfUser?userId=69cbf88c99bff32b1904f106&toUserId=69cbf88c99bff32b1904f106",
  method: "GET",
  headers: {
    "key": "hXrTnpypYU"
  }
};

const req = https.request(options, (res) => {
  let data = "";
  res.on("data", (chunk) => {
    data += chunk;
  });
  res.on("end", () => {
    try {
      const json = JSON.parse(data);
      console.log("Production API Response Status:", json.status);
      console.log("Total Reels:", json.reels ? json.reels.length : 0);
      console.log("Total Posts:", json.posts ? json.posts.length : 0);
      console.log("Total Playlist Videos:", json.playlistVideos ? json.playlistVideos.length : 0);
      
      console.log("\n--- REELS ---");
      if (json.reels) {
        for (const v of json.reels) {
          console.log({ id: v._id, caption: v.caption, type: v.type, isReel: v.isReel, playlistId: v.playlistId });
        }
      }
      console.log("\n--- POSTS ---");
      if (json.posts) {
        for (const v of json.posts) {
          console.log({ id: v._id, caption: v.caption, type: v.type, isReel: v.isReel, playlistId: v.playlistId });
        }
      }
      console.log("\n--- PLAYLIST VIDEOS ---");
      if (json.playlistVideos) {
        for (const v of json.playlistVideos) {
          console.log({ id: v._id, caption: v.caption, type: v.type, isReel: v.isReel, playlistId: v.playlistId });
        }
      }
    } catch (e) {
      console.log("Error parsing response:", e);
      console.log("Raw Data:", data);
    }
  });
});

req.on("error", (e) => {
  console.error("Problem with request:", e);
});

req.end();
