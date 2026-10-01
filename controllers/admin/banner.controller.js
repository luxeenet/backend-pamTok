const Banner = require("../../models/banner.model");
const fs = require("fs");

// Storage Service
const storageService = require("../../services/storage/StorageService");

const { deleteFile } = require("../../util/deletefile");
const { del } = require("../../services/redis.service");

//get banner
exports.getBanner = async (req, res) => {
  try {
    const banner = await Banner.find({}).sort({ createdAt: -1 });

    return res.status(200).json({ status: true, message: "Retrive banner.", data: banner });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//create banner
exports.createBanner = async (req, res) => {
  try {
    if (!req.file) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const banner = new Banner();
    if (req.file) {
      const uploadResult = await storageService.uploadFile(req.file, "banners");
      banner.image = uploadResult.url;
    }
    await banner.save();
    del("cache:/client/banner/getBanner").catch(() => {});

    return res.status(200).json({
      status: true,
      message: "Banner has been created by admin!",
      data: banner,
    });
  } catch (error) {
    if (req.file) deleteFile(req.file);
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//update banner
exports.updateBanner = async (req, res) => {
  try {
    if (!req.query.bannerId) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const banner = await Banner.findById(req.query.bannerId);
    if (!banner) {
      if (req.file) deleteFile(req.file);
      return res.status(200).json({ status: false, message: "Oops ! Banner does not found!" });
    }

    if (req?.file) {
      if (banner.image) {
        await storageService.deleteFile(banner.image);
      }
      const uploadResult = await storageService.uploadFile(req.file, "banners");
      banner.image = uploadResult.url;
    }

    await banner.save();
    del("cache:/client/banner/getBanner").catch(() => {});

    return res.status(200).json({
      status: true,
      message: "Banner has been updated by admin!",
      data: banner,
    });
  } catch (error) {
    console.log(error);
    if (req.file) deleteFile(req.file);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//delete banner
exports.deleteBanner = async (req, res) => {
  try {
    if (!req.query.bannerId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const banner = await Banner.findById(req.query.bannerId);
    if (!banner) {
      return res.status(200).json({ status: false, message: "Oops ! Banner does not found!" });
    }

    if (banner?.image) {
      await storageService.deleteFile(banner.image);
    }

    await banner.deleteOne();
    del("cache:/client/banner/getBanner").catch(() => {});

    return res.status(200).json({
      status: true,
      message: "Banner has been deleted by admin!",
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

//banner is active or not
exports.isActive = async (req, res) => {
  try {
    if (!req.query.bannerId) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details!" });
    }

    const banner = await Banner.findById(req.query.bannerId);
    if (!banner) {
      return res.status(200).json({ status: false, message: "Oops ! Banner does not found!" });
    }

    banner.isActive = !banner.isActive;
    await banner.save();
    del("cache:/client/banner/getBanner").catch(() => {});

    return res.status(200).json({
      status: true,
      message: "Banner has been updated by admin!",
      data: banner,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};
