const InterestCategory = require("../../models/interestCategory.model");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const storageService = require("../../services/storage/StorageService");
const { deleteFile } = require("../../util/deletefile");
const mongoose = require("mongoose");
const { del } = require("../../services/redis.service");

// Create InterestCategory
exports.create = async (req, res) => {
  try {
    if (!req.body.name) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "Category name is required!" });
    }

    const interestCategory = new InterestCategory();
    interestCategory.name = req.body.name.trim();
    interestCategory.isActive = req.body.isActive !== undefined ? (req.body.isActive === "true" || req.body.isActive === true) : true;
    interestCategory.keywords = req.body.keywords ? (typeof req.body.keywords === "string" ? req.body.keywords.split(",").map(k => k.trim()) : req.body.keywords) : [];

    if (req.file) {
      const uploadResult = await storageService.uploadFile(req.file, "interestCategories");
      interestCategory.image = uploadResult.url;
    }

    await interestCategory.save();
    del("cache:/client/interestCategory/getAll").catch(() => {});

    return res.status(200).json({
      status: true,
      message: "InterestCategory created by admin!",
      interestCategory,
    });
  } catch (error) {
    if (req.file) deleteFile(req.file);
    console.log(error);
    return res.status(500).json({
      status: false,
      error: error.message || "Internal Server Error",
    });
  }
};

// Update InterestCategory
exports.update = async (req, res) => {
  try {
    if (!req.query.interestCategoryId) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "interestCategoryId is required!" });
    }

    const interestCategory = await InterestCategory.findById(req.query.interestCategoryId);
    if (!interestCategory) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "InterestCategory not found!" });
    }

    if (req.file) {
      if (interestCategory.image) {
        await storageService.deleteFile(interestCategory.image);
      }
      const uploadResult = await storageService.uploadFile(req.file, "interestCategories");
      interestCategory.image = uploadResult.url;
    }

    if (req.body.name) {
      interestCategory.name = req.body.name.trim();
    }
    if (req.body.isActive !== undefined) {
      interestCategory.isActive = req.body.isActive === "true" || req.body.isActive === true;
    }
    if (req.body.keywords !== undefined) {
      interestCategory.keywords = typeof req.body.keywords === "string" ? req.body.keywords.split(",").map(k => k.trim()) : req.body.keywords;
    }

    await interestCategory.save();
    del("cache:/client/interestCategory/getAll").catch(() => {});

    return res.status(200).json({
      status: true,
      message: "InterestCategory updated by admin!",
      interestCategory,
    });
  } catch (error) {
    if (req.file) deleteFile(req.file);
    console.log(error);
    return res.status(500).json({
      status: false,
      error: error.message || "Internal Server Error",
    });
  }
};

// Get All InterestCategories (Admin)
exports.getInterestCategory = async (req, res) => {
  try {
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 100;

    const [totalInterestCategory, interestCategory] = await Promise.all([
      InterestCategory.countDocuments(),
      InterestCategory.find()
        .sort({ name: 1 })
        .skip((start - 1) * limit)
        .limit(limit),
    ]);

    return res.status(200).json({
      status: true,
      message: "InterestCategories retrieved successfully.",
      totalInterestCategory,
      interestCategory,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

// Delete InterestCategory
exports.destroy = async (req, res) => {
  try {
    if (!req.query.interestCategoryId) {
      return res.status(200).json({ status: false, message: "interestCategoryId is required!" });
    }

    const interestCategory = await InterestCategory.findById(req.query.interestCategoryId);
    if (!interestCategory) {
      return res.status(200).json({ status: false, message: "InterestCategory not found." });
    }

    if (interestCategory.image) {
      await storageService.deleteFile(interestCategory.image);
    }

    // Set any video or post that used this category to null category
    await Promise.all([
      Video.updateMany({ categoryId: interestCategory._id }, { $set: { categoryId: null } }),
      Post.updateMany({ categoryId: interestCategory._id }, { $set: { categoryId: null } }),
    ]);

    await interestCategory.deleteOne();
    del("cache:/client/interestCategory/getAll").catch(() => {});

    return res.status(200).json({ status: true, message: "InterestCategory has been deleted by admin!" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      error: error.message || "Internal Server Error",
    });
  }
};
