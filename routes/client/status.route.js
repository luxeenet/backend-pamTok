const express = require("express");
const route = express.Router();
const multer = require("multer");
const storage = multer.diskStorage({});
const upload = multer({ storage });

const StatusController = require("../../controllers/client/status.controller");

const cpUpload = upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 },
    { name: "videoImage", maxCount: 1 },
    { name: "videoUrl", maxCount: 1 },
]);

route.post("/create", cpUpload, StatusController.createStatus);
route.get("/getFollowed",     StatusController.getFollowedStatuses);
route.get("/getAlgorithmic",  StatusController.getAlgorithmicStatuses);
route.post("/view",   StatusController.viewStatus);
route.get("/viewers", StatusController.getStatusViewers);
route.post("/like",   StatusController.likeStatus);
route.delete("/delete", StatusController.deleteStatus);

module.exports = route;
