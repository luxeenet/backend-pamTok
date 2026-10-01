//express
const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");

//controller
const watchHistoryController = require("../../controllers/client/watchHistory.controller");

//when user view the video create watchHistory of the particular video
route.post("/createWatchHistory", checkAccessWithSecretKey(), watchHistoryController.createWatchHistory);

//get recently watched history
route.get("/getWatchHistory", checkAccessWithSecretKey(), watchHistoryController.getWatchHistory);

//get full watch history grouped by date
route.get("/getFullWatchHistory", checkAccessWithSecretKey(), watchHistoryController.getFullWatchHistory);

module.exports = route;
