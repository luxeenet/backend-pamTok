//express
const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");

//controller
const bannerController = require("../../controllers/client/banner.controller");
const { cacheMiddleware } = require("../../services/redis.service");

//get banner
route.get("/getBanner", checkAccessWithSecretKey(), cacheMiddleware(3600), bannerController.getBanner);

module.exports = route;
