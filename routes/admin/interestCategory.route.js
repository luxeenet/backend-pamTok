const express = require("express");
const route = express.Router();
const multer = require("multer");
const storage = require("../../util/multer");
const upload = multer({ storage });
const checkAccessWithSecretKey = require("../../checkAccess");
const interestCategoryController = require("../../controllers/admin/interestCategory.controller");

// Create InterestCategory
route.post("/create", checkAccessWithSecretKey(), upload.single("image"), interestCategoryController.create);

// Update InterestCategory
route.patch("/update", checkAccessWithSecretKey(), upload.single("image"), interestCategoryController.update);

// Get All InterestCategories (Admin)
route.get("/getInterestCategory", checkAccessWithSecretKey(), interestCategoryController.getInterestCategory);

// Delete InterestCategory
route.delete("/deleteInterestCategory", checkAccessWithSecretKey(), interestCategoryController.destroy);

module.exports = route;
