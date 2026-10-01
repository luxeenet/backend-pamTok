const express = require("express");
const route = express.Router();
const checkAccessWithSecretKey = require("../../checkAccess");
const interestCategoryController = require("../../controllers/client/interestCategory.controller");
const { cacheMiddleware } = require("../../services/redis.service");

// Get all active interest categories for client apps
route.get("/getAll", checkAccessWithSecretKey(), cacheMiddleware(3600), interestCategoryController.getInterestCategories);

module.exports = route;
