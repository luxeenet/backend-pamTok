const express = require("express");
const route = express.Router();
const multer = require("multer");
const storage = require("../../util/multer");
const upload = multer({ storage });

const PlaylistController = require("../../controllers/client/playlist.controller");
const checkAccess = require("../../checkAccess");

// All routes require access key
route.use(checkAccess());

route.post("/create", upload.single("image"), PlaylistController.createPlaylist);
route.patch("/update", upload.single("image"), PlaylistController.updatePlaylist);
route.delete("/delete", PlaylistController.deletePlaylist);
route.get("/myPlaylists", PlaylistController.getMyPlaylists);
route.get("/userPlaylists", PlaylistController.getUserPlaylists);
route.get("/details", PlaylistController.getPlaylistDetails);
route.get("/purchased", PlaylistController.getPurchasedContent);
route.post("/purchasePlaylist", PlaylistController.purchasePlaylist);
route.post("/purchaseVideo", PlaylistController.purchaseVideo);

module.exports = route;
