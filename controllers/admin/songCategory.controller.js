const SongCategory = require("../../models/songCategory.model");
const Song = require("../../models/song.model");
const SongFavorite = require("../../models/songFavorite.model");
const Notification = require("../../models/notification.model");
const Video = require("../../models/video.model");
const PostOrVideoComment = require("../../models/postOrvideoComment.model");
const LikeHistoryOfpostOrvideo = require("../../models/likeHistoryOfpostOrvideo.model");
const LikeHistoryOfpostOrvideoComment = require("../../models/likeHistoryOfpostOrvideoComment.model");
const Report = require("../../models/report.model");
const HashTagUsageHistory = require("../../models/hashTagUsageHistory.model");
const WatchHistory = require("../../models/watchHistory.model");
const fs = require("fs");

// Storage Service
const storageService = require("../../services/storage/StorageService");

const { deleteFile } = require("../../util/deletefile");
const mongoose = require("mongoose");

//create songCategory
exports.create = async (req, res) => {
  try {
    if (!req.body.name || !req.file) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const songCategory = new SongCategory();

    songCategory.name = req.body.name;
    if (req.file) {
      const uploadResult = await storageService.uploadFile(req.file, "songCategories");
      songCategory.image = uploadResult.url;
    }
    await songCategory.save();

    return res.status(200).json({
      status: true,
      message: "SongCategory created by admin!",
      songCategory: songCategory,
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

//update songCategory
exports.update = async (req, res) => {
  try {
    if (!req.query.songCategoryId) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "songCategoryId must be required!!" });
    }

    const songCategory = await SongCategory.findOne({ _id: req.query.songCategoryId });
    if (!songCategory) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "songCategory does not found!!" });
    }

    if (req.file) {
      if (songCategory.image) {
        await storageService.deleteFile(songCategory.image);
      }
      const uploadResult = await storageService.uploadFile(req.file, "songCategories");
      songCategory.image = uploadResult.url;
    }

    songCategory.name = req.body.name ? req.body.name.trim() : songCategory.name;
    await songCategory.save();

    return res.status(200).json({
      status: true,
      message: "SongCategory updated by admin!",
      songCategory: songCategory,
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

//get all songCategory
exports.getSongCategory = async (req, res, next) => {
  try {
    const start = req.query.start ? parseInt(req.query.start) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit) : 20;

    const [totalSongCategory, songCategory] = await Promise.all([
      SongCategory.countDocuments(),
      SongCategory.find()
        .sort({ createdAt: -1 })
        .skip((start - 1) * limit)
        .limit(limit),
    ]);

    return res.status(200).json({
      status: true,
      message: "SongCategories get by admin.",
      totalSongCategory: totalSongCategory,
      songCategory: songCategory,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//delete songCategory
exports.destroy = async (req, res) => {
  try {
    if (!req.query.songCategoryId) {
      return res.status(200).json({ status: false, message: "songCategoryId must be required!" });
    }

    const songCategoryId = new mongoose.Types.ObjectId(req.query.songCategoryId);

    const songCategory = await SongCategory.findById(songCategoryId);
    if (!songCategory) {
      return res.status(200).json({ status: false, message: "No songCategory found with the provided ID." });
    }

    if (songCategory?.image) {
      await storageService.deleteFile(songCategory.image);
    }

    res.status(200).json({ status: true, message: "SongCategory has been deleted by admin!" });

    const songsToDelete = await Song.find({ songCategoryId: songCategoryId });

    await songsToDelete.map(async (song) => {
      if (song?.songImage) {
        await storageService.deleteFile(song.songImage);
      }

      if (song?.songLink) {
        await storageService.deleteFile(song.songLink);
      }

      const videosToDelete = await Video.find({ songId: song?._id });

      await videosToDelete.map(async (video) => {
        if (video?.videoImage) {
          await storageService.deleteFile(video.videoImage);
        }

        if (video?.videoUrl) {
          await storageService.deleteFile(video.videoUrl);
        }

        await Promise.all([
          LikeHistoryOfpostOrvideo.deleteMany({ videoId: video._id }),
          PostOrVideoComment.deleteMany({ videoId: video._id }),
          LikeHistoryOfpostOrvideoComment.deleteMany({ videoId: video._id }),
          WatchHistory.deleteMany({ videoId: video._id }),
          HashTagUsageHistory.deleteMany({ videoId: video._id }),
          Notification.deleteMany({ $or: [{ otherUserId: video?.userId }, { userId: video?.userId }] }),
          Report.deleteMany({ videoId: video._id }),
          Video.deleteOne({ _id: video._id }),
        ]);
      });

      await SongFavorite.deleteMany({ songId: song?._id });
      await song.deleteOne();
    });

    await songCategory.deleteOne();
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      error: error.message || "Internal Server Error",
    });
  }
};
