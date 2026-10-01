const http = require("http");

const options = {
  hostname: "127.0.0.1",
  port: 5000,
  path: "/client/video/videosOfUser?userId=69cbf88c99bff32b1904f106&toUserId=69cbf88c99bff32b1904f106",
  method: "GET",
  headers: {
    "key": "hXrTnpypYU"
  }
};

const req = http.request(options, (res) => {
  let data = "";
  res.on("data", (chunk) => {
    data += chunk;
  });
  res.on("end", () => {
    try {
      const json = JSON.parse(data);
      console.log("\n--- REELS IN RESPONSE ---");
      if (json.reels) {
        for (const v of json.reels) {
          console.log({ id: v._id, caption: v.caption, type: v.type, isReel: v.isReel, playlistId: v.playlistId });
        }
      }
      console.log("\n--- POSTS IN RESPONSE ---");
      if (json.posts) {
        for (const v of json.posts) {
          console.log({ id: v._id, caption: v.caption, type: v.type, isReel: v.isReel, playlistId: v.playlistId });
        }
      }
      console.log("\n--- PLAYLIST VIDEOS IN RESPONSE ---");
      if (json.playlistVideos) {
        for (const v of json.playlistVideos) {
          console.log({ id: v._id, caption: v.caption, type: v.type, isReel: v.isReel, playlistId: v.playlistId });
        }
      }
      console.log("\n--- GENERAL DATA IN RESPONSE ---");
      if (json.data) {
        for (const v of json.data) {
          console.log({ id: v._id, caption: v.caption, type: v.type, isReel: v.isReel, playlistId: v.playlistId });
        }
      }
    } catch (e) {
      console.log("Error:", e);
    }
  });
});
req.end();
