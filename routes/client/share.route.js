const express = require("express");
const route = express.Router();

const ShareController = require("../../controllers/client/share.controller");

route.get("/:type/:id", ShareController.shareContent);

module.exports = route;
