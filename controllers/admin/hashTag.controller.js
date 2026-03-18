const HashTag = require("../../models/hashTag.model");
const fs = require("fs");
const mongoose = require("mongoose");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const HashTagUsageHistory = require("../../models/hashTagUsageHistory.model");

// Storage Service
const storageService = require("../../services/storage/StorageService");

const { deleteFiles } = require("../../util/deletefile");

//craete hashTag
exports.create = async (req, res) => {
  try {
    if (!req.files || !req.body.hashTag) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const hashTag = req.body.hashTag.trim();

    const alreadyExist = await HashTag.findOne({ hashTag: hashTag }).lean();

    if (alreadyExist) {
      return res.status(200).json({
        status: false,
        message: "HashTag already exist.",
      });
    } else {
      const newHashTag = new HashTag();
      newHashTag.hashTag = hashTag;

      if (req.files.hashTagIcon) {
        const uploadResult = await storageService.uploadFile(req.files.hashTagIcon[0], "hashtags/icons");
        newHashTag.hashTagIcon = uploadResult.url;
      }

      if (req.files.hashTagBanner) {
        const uploadResult = await storageService.uploadFile(req.files.hashTagBanner[0], "hashtags/banners");
        newHashTag.hashTagBanner = uploadResult.url;
      }

      await newHashTag.save();

      return res.status(200).json({
        status: true,
        message: "HashTag created by the admin.",
        data: newHashTag,
      });
    }
  } catch (error) {
    if (req.files) deleteFiles(req.files);
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//update hashTag
exports.update = async (req, res) => {
  try {
    if (!req.query.hashTagId) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "hashTagId must be requried." });
    }

    const hashTagId = new mongoose.Types.ObjectId(req.query.hashTagId);

    const hashTag = await HashTag.findById(hashTagId);
    if (!hashTag) {
      if (req.files) deleteFiles(req.files);
      return res.status(200).json({ status: false, message: "hashTag does not found." });
    }

    if (req?.files?.hashTagBanner) {
      if (hashTag.hashTagBanner) {
        await storageService.deleteFile(hashTag.hashTagBanner);
      }
      const uploadResult = await storageService.uploadFile(req.files.hashTagBanner[0], "hashtags/banners");
      hashTag.hashTagBanner = uploadResult.url;
    }

    if (req.files.hashTagIcon) {
      if (hashTag.hashTagIcon) {
        await storageService.deleteFile(hashTag.hashTagIcon);
      }
      const uploadResult = await storageService.uploadFile(req.files.hashTagIcon[0], "hashtags/icons");
      hashTag.hashTagIcon = uploadResult.url;
    }

    hashTag.hashTag = req.body.hashTag ? req.body.hashTag : hashTag.hashTag;
    await hashTag.save();

    return res.status(200).json({ status: true, message: "HashTag has been updated by the admin.", data: hashTag });
  } catch (error) {
    if (req.files) deleteFiles(req.files);
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//get hashTag
exports.getbyadmin = async (req, res, next) => {
  try {
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;

    const [totalHashTag, hashTag] = await Promise.all([
      HashTag.countDocuments(),

      HashTag.aggregate([
        {
          $lookup: {
            from: "hashtagusagehistories",
            localField: "_id",
            foreignField: "hashTagId",
            as: "usageHistory",
          },
        },
        {
          $addFields: {
            usageCount: { $size: "$usageHistory" },
          },
        },
        {
          $project: {
            usageHistory: 0,
          },
        },
        {
          $sort: { usageCount: -1 },
        },
        {
          $skip: (start - 1) * limit,
        },
        {
          $limit: limit,
        },
      ]),
    ]);

    return res.status(200).json({
      status: true,
      message: "Hashtag get by the admin.",
      total: totalHashTag,
      data: hashTag,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//delete hashTag
exports.delete = async (req, res, next) => {
  try {
    if (!req.query.hashTagId) {
      return res.status(200).json({ status: false, message: "hashTagId must be requried." });
    }

    const hashTagId = new mongoose.Types.ObjectId(req.query.hashTagId);

    const hashTag = await HashTag.findById(hashTagId);
    if (!hashTag) {
      return res.status(200).json({ status: false, message: "hashTag does not found." });
    }

    if (hashTag.hashTagBanner) {
      await storageService.deleteFile(hashTag.hashTagBanner);
    }

    if (hashTag.hashTagIcon) {
      await storageService.deleteFile(hashTag.hashTagIcon);
    }

    res.status(200).json({ status: true, message: "HashTag has been deleted by the admin." });

    const [updatedVideos, updatedPosts, deleteHistory] = await Promise.all([
      Video.updateMany({ hashTagId: { $in: [hashTag._id] } }, { $pull: { hashTagId: hashTag._id } }),
      Post.updateMany({ hashTagId: { $in: [hashTag._id] } }, { $pull: { hashTagId: hashTag._id } }),
      HashTagUsageHistory.deleteMany({ hashTagId: hashTag._id }),
    ]);

    await hashTag.deleteOne();
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//get all hashTag for deopdown
exports.getHashtag = async (req, res, next) => {
  try {
    const hashTag = await HashTag.find().sort({ createdAt: -1 });

    return res.status(200).json({
      status: true,
      message: "Retrive HashTag.",
      data: hashTag,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};
