const ffmpeg = require("fluent-ffmpeg");
const path = require("path");
const fs = require("fs");
const dayjs = require("dayjs");
const mongoose = require("mongoose");
const storageService = require("./storage/StorageService");
const ModerationService = require("./moderation.service");
const { deleteFiles } = require("../util/deletefile");
const { rejectContent } = require("../util/rejectionHelper");
const { getLinkMetadata } = require("../util/linkPreviewHelper");
const Video = require("../models/video.model");
const User = require("../models/user.model");
const HashTag = require("../models/hashTag.model");
const HashTagUsageHistory = require("../models/hashTagUsageHistory.model");
const FollowerFollowing = require("../models/followerFollowing.model");

// Helper: Run Optimization
const runOptimization = (input, output, height, maxRate) => {
  return new Promise((resolve, reject) => {
    ffmpeg(input)
      .outputOptions([
        "-vcodec libx264",
        "-crf 28",
        "-preset fast",
        `-vf scale=-2:${height}`,
        `-maxrate ${maxRate}`,
        "-bufsize 1M",
        "-pix_fmt yuv420p",
        "-movflags +faststart"
      ])
      .audioCodec("aac")
      .audioBitrate("64k")
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .save(output);
  });
};

// Helper: Generate Thumbnail
const generateThumbnail = (input, output) => {
  return new Promise((resolve, reject) => {
    ffmpeg(input)
      .outputOptions([
        "-ss 0.5",     // Seek to 0.5s to avoid initial black/blank frames
        "-vframes 1"   // Extract exactly 1 frame
      ])
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .save(output);
  });
};

// Helper: Optimize Image
const optimizeImage = (input, output) => {
  return new Promise((resolve, reject) => {
    ffmpeg(input)
      .outputOptions([
        "-vf scale=w=1080:h=1920:force_original_aspect_ratio=decrease",
        "-q:v 5"
      ])
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .save(output);
  });
};

const crypto = require("crypto");
const { exec } = require("child_process");

// Helper: Emit dynamic progress via socket
const emitProgress = (userId, videoId, status, progress, message) => {
  if (global.io && userId) {
    global.io.in("globalRoom:" + userId.toString()).emit("videoProcessingProgress", {
      videoId: videoId.toString(),
      status,
      progress,
      message
    });
  }
};
exports.emitProgress = emitProgress;

// Helper: Secure HLS Transcoder
const transcodeToHLS = async (inputPath, outputDir, videoId, apiBaseUrl, isChallenger = false) => {
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  // Pre-create the subdirectories for HLS streams so FFmpeg doesn't fail writing files
  for (let i = 0; i < 4; i++) {
    const subDir = path.join(outputDir, `stream_${i}`);
    if (!fs.existsSync(subDir)) {
      fs.mkdirSync(subDir, { recursive: true });
    }
  }

  // 1. Generate secure random 16-byte key
  const keyBytes = crypto.randomBytes(16);
  const keyHex = keyBytes.toString("hex");

  // 2. Write key file locally
  const keyPath = path.join(outputDir, "enc.key");
  fs.writeFileSync(keyPath, keyBytes);

  // 3. Write keyinfo file locally (force https protocol for mixed content safety)
  const secureApiBaseUrl = apiBaseUrl ? apiBaseUrl.replace(/^http:\/\//i, "https://") : "https://realapi.pamtok.com";
  const keyUrl = `${secureApiBaseUrl}/client/video/key/${videoId}?key=${process.env.secretKey}${isChallenger ? "&isChallenger=true" : ""}`;
  const keyInfoPath = path.join(outputDir, "enc.keyinfo");

  const keyInfoContent = `${keyUrl}\n${keyPath.replace(/\\/g, "/")}\n`;
  fs.writeFileSync(keyInfoPath, keyInfoContent);

  // 4. Run highly optimized multi-bitrate HLS ffmpeg command with AES encryption
  // Uses CRF 28 + maxrate caps to dramatically save bandwidth while keeping visual quality clean
  // Uses g 60 / keyint 60 (2s keyframe distance at 30fps) for fast buffer loading on mobile
  const ffmpegCmd = `ffmpeg -y -threads 4 -i "${inputPath}" ` +
    `-filter_complex "[0:v]split=4[v1][v2][v3][v4];[v1]scale=-2:720[v1out];[v2]scale=-2:480[v2out];[v3]scale=-2:360[v3out];[v4]scale=-2:240[v4out]" ` +
    `-map "[v1out]" -map 0:a? -c:v:0 libx264 -preset veryfast -crf 27 -maxrate:v:0 1200k -bufsize:v:0 1800k -g 60 -keyint_min 60 ` +
    `-map "[v2out]" -map 0:a? -c:v:1 libx264 -preset veryfast -crf 28 -maxrate:v:1 700k -bufsize:v:1 1000k -g 60 -keyint_min 60 ` +
    `-map "[v3out]" -map 0:a? -c:v:2 libx264 -preset veryfast -crf 29 -maxrate:v:2 400k -bufsize:v:2 600k -g 60 -keyint_min 60 ` +
    `-map "[v4out]" -map 0:a? -c:v:3 libx264 -preset veryfast -crf 30 -maxrate:v:3 200k -bufsize:v:3 300k -g 60 -keyint_min 60 ` +
    `-c:a aac -b:a 64k -ac 2 -f hls -hls_time 3 -hls_playlist_type vod ` +
    `-hls_key_info_file "${keyInfoPath.replace(/\\/g, "/")}" ` +
    `-master_pl_name master.m3u8 ` +
    `-var_stream_map "v:0,a:0 v:1,a:1 v:2,a:2 v:3,a:3" ` +
    `-hls_segment_filename "${path.join(outputDir, "stream_%v/data_%03d.ts").replace(/\\/g, "/")}" ` +
    `"${path.join(outputDir, "stream_%v/playlist.m3u8").replace(/\\/g, "/")}"`;

  console.log(`[FFmpeg HLS] Starting transcode for video: ${videoId}`);
  console.log(`[FFmpeg HLS] Command: ${ffmpegCmd}`);
  return new Promise((resolve, reject) => {
    exec(ffmpegCmd, (error, stdout, stderr) => {
      console.log(`[FFmpeg HLS] Process finished. stdout: ${stdout || "None"}`);
      if (stderr) {
        console.warn(`[FFmpeg HLS] stderr output: ${stderr}`);
      }

      // Clean up key and keyinfo locally immediately so they cannot be fetched
      if (fs.existsSync(keyInfoPath)) fs.unlinkSync(keyInfoPath);
      if (fs.existsSync(keyPath)) fs.unlinkSync(keyPath);

      if (error) {
        console.error(`[FFmpeg HLS Error for video ${videoId}]:`, error);
        return reject(error);
      }
      console.log(`[FFmpeg HLS] Successful transcode for video: ${videoId}. Key: ${keyHex}`);
      resolve(keyHex);
    });
  });
};

// Helper: Upload HLS directories recursively
const uploadHlsDirectory = async (localDir, targetFolder) => {
  const files = [];
  const getFilesRecursively = (dir) => {
    if (!fs.existsSync(dir)) return;
    const list = fs.readdirSync(dir);
    for (const file of list) {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);
      if (stat && stat.isDirectory()) {
        getFilesRecursively(filePath);
      } else {
        files.push(filePath);
      }
    }
  };
  getFilesRecursively(localDir);

  for (const filePath of files) {
    const relativePath = path.relative(localDir, filePath).replace(/\\/g, "/");
    let mimetype = "application/octet-stream";
    if (relativePath.endsWith(".m3u8")) {
      mimetype = "application/x-mpegURL";
    } else if (relativePath.endsWith(".ts")) {
      mimetype = "video/MP2T";
    }

    await storageService.uploadFile({
      path: filePath,
      filename: relativePath,
      mimetype: mimetype
    }, targetFolder);
  }
};

// Helper: Clean up files or directories recursively
const cleanUpDirectory = (dirPath) => {
  if (fs.existsSync(dirPath)) {
    const stat = fs.statSync(dirPath);
    if (stat.isDirectory()) {
      const list = fs.readdirSync(dirPath);
      for (const file of list) {
        cleanUpDirectory(path.join(dirPath, file));
      }
      fs.rmdirSync(dirPath);
    } else {
      fs.unlinkSync(dirPath);
    }
  }
};


exports.processVideoBackground = async (video, reqFiles, reqBody, apiBaseUrl) => {
  console.log(`\x1b[36m[Background]\x1b[0m Processing ${video.type}: ${video._id}`);
  emitProgress(video.userId, video._id, "processing", 10, "Uploading & generating thumbnail...");
  try {
    let res720, res480, res360, res240;
    const localPathsToCleanup = [];
    const timestamp = Date.now();

    const hasImages = reqFiles && reqFiles.images && reqFiles.images.length > 0;
    const hasVideo = reqFiles && reqFiles.videoUrl && reqFiles.videoUrl.length > 0 && !hasImages;

    if (video.type === "image_carousel" || (video.type === "post" && hasImages)) {
      const imageFiles = (reqFiles && reqFiles.images && reqFiles.images.length > 0) ? reqFiles.images : (reqFiles ? reqFiles.videoUrl : []);
      const processedImageUrls = [];

      for (let i = 0; i < imageFiles.length; i++) {
        const originalPath = imageFiles[i].path;
        localPathsToCleanup.push(originalPath);

        // Moderation check on original image
        const isNSFW = await ModerationService.moderateImage(originalPath);
        if (isNSFW) {
          await rejectContent(video._id, video.userId, "video", "nsfw");
          localPathsToCleanup.forEach(p => { if (fs.existsSync(p)) fs.unlinkSync(p); });
          return;
        }

        if (process.env.STORAGE_DRIVER === "r2") {
          // Upload original to R2 directly, dynamic transformations are done by Cloudflare on-the-fly
          const uploadResult = await storageService.uploadFile(imageFiles[i], "videos/images");
          // Generate on-the-fly optimized URL using Cloudflare Image Transformation
          const optimizedUrl = storageService.getOptimizedImageUrl(uploadResult.key, { width: 1080, quality: 75 });
          processedImageUrls.push(optimizedUrl);

          if (i === 0) {
            video.videoImage = storageService.getOptimizedImageUrl(uploadResult.key, { width: 400, quality: 70 });
          }
        } else {
          // Fallback to local optimization
          const optimizedFileName = `optimized_${Date.now()}_${i}.jpg`;
          const optimizedPath = path.resolve(`storage/${optimizedFileName}`);

          await optimizeImage(originalPath, optimizedPath);
          localPathsToCleanup.push(optimizedPath);

          const uploadResult = await storageService.uploadFile({
            path: optimizedPath,
            filename: optimizedFileName,
            mimetype: "image/jpeg"
          }, "videos/images");

          processedImageUrls.push(uploadResult.url);
          if (i === 0) video.videoImage = uploadResult.url;
        }
      }
      video.images = processedImageUrls;

      if (reqFiles && reqFiles.videoUrl && reqFiles.videoUrl.length > 0 && !video.songId) {
        const audioFile = reqFiles.videoUrl[0];
        const uploadResult = await storageService.uploadFile(audioFile, "videos/urls");
        video.videoUrl = uploadResult.url;
        video.videoUrl720p = uploadResult.url;
        video.videoUrlMedium = uploadResult.url;
        video.videoUrlLow = uploadResult.url;
      }
    } else if (video.type === "video" || (video.type === "post" && hasVideo)) {
      const originalVideoPath = reqFiles.videoUrl[0].path;

      // Probe video dimensions using ffprobe
      try {
        const metadata = await new Promise((resolve, reject) => {
          ffmpeg.ffprobe(originalVideoPath, (err, meta) => {
            if (err) reject(err);
            else resolve(meta);
          });
        });
        if (metadata && metadata.streams) {
          const videoStream = metadata.streams.find(s => s.codec_type === "video");
          if (videoStream) {
            const width = videoStream.width || 0;
            const height = videoStream.height || 0;
            if (width > 0 && height > 0) {
              video.width = width;
              video.height = height;
              video.aspectRatio = width / height;
              console.log(`[Background] Probed Video dimensions: ${width}x${height} (aspect ratio: ${video.aspectRatio})`);
            }
          }
        }
      } catch (err) {
        console.warn(`[Background] Failed to probe video dimensions: ${err.message}`);
      }

      const fileNameThumb = `storage/thumb_${timestamp}.jpg`;
      const thumbPath = path.resolve(fileNameThumb);

      localPathsToCleanup.push(originalVideoPath, thumbPath);

      if (reqFiles?.videoImage) {
        const uploadResult = await storageService.uploadFile(reqFiles.videoImage[0], "videos/images");
        if (process.env.STORAGE_DRIVER === "r2") {
          video.videoImage = storageService.getOptimizedImageUrl(uploadResult.key, { width: 720, quality: 75 });
        } else {
          video.videoImage = uploadResult.url;
        }
      } else {
        await generateThumbnail(originalVideoPath, thumbPath);

        // Moderation check on thumbnail
        const isNSFW = await ModerationService.moderateImage(thumbPath);
        if (isNSFW) {
          await rejectContent(video._id, video.userId, "video", "nsfw");
          localPathsToCleanup.forEach(p => { if (fs.existsSync(p)) fs.unlinkSync(p); });
          return;
        }

        const uploadResult = await storageService.uploadFile({ path: thumbPath, filename: path.basename(thumbPath), mimetype: "image/jpeg" }, "videos/images");
        if (process.env.STORAGE_DRIVER === "r2") {
          video.videoImage = storageService.getOptimizedImageUrl(uploadResult.key, { width: 720, quality: 75 });
        } else {
          video.videoImage = uploadResult.url;
        }
      }

      // Moderation: Check NSFW & Copyright on original video before processing HLS
      const isNSFW = await ModerationService.moderateVideo(originalVideoPath);
      if (isNSFW) {
        emitProgress(video.userId, video._id, "failed", 0, "Inappropriate content detected.");
        await rejectContent(video._id, video.userId, "video", "nsfw");
        localPathsToCleanup.forEach(p => { if (fs.existsSync(p)) fs.unlinkSync(p); });
        return;
      }

      emitProgress(video.userId, video._id, "processing", 35, "Scanning safety constraints...");

      // Determine HLS folder name and path
      const hlsDirName = `hls_${video._id}`;
      const hlsLocalDir = path.resolve(`storage/${hlsDirName}`);
      localPathsToCleanup.push(hlsLocalDir);

      // Construct API base URL dynamically
      const finalApiUrl = apiBaseUrl || (process.env.LOCAL_PUBLIC_URL ? new URL(process.env.LOCAL_PUBLIC_URL).origin : "https://api.pamtok.com");

      emitProgress(video.userId, video._id, "processing", 65, "Encoding high-efficiency HLS streams...");

      // Transcode to adaptive bitrate HLS with AES-128 encryption
      const keyHex = await transcodeToHLS(originalVideoPath, hlsLocalDir, video._id, finalApiUrl);
      video.hlsEncryptionKey = keyHex;

      if (process.env.STORAGE_DRIVER === "r2") {
        emitProgress(video.userId, video._id, "processing", 80, "Uploading HLS streams to Cloudflare R2...");
        await uploadHlsDirectory(hlsLocalDir, hlsDirName);
        const masterUrl = storageService.getPublicUrl(`${hlsDirName}/master.m3u8`);
        video.videoUrl720p = masterUrl;
        video.videoUrl = masterUrl;
        video.videoUrlMedium = masterUrl;
        video.videoUrlLow = masterUrl;
      } else {
        emitProgress(video.userId, video._id, "processing", 85, "Finalizing local HLS stream...");
        const masterUrl = storageService.getPublicUrl(`${hlsDirName}/master.m3u8`);
        video.videoUrl720p = masterUrl;
        video.videoUrl = masterUrl;
        video.videoUrlMedium = masterUrl;
        video.videoUrlLow = masterUrl;
      }
    }

    // Metadata Parsing
    const commentText = video.caption || "";
    const hashtagText = video.hashTagId ? video.hashTagId.join(" ") : "";
    if (ModerationService.moderateText(`${commentText} ${hashtagText}`)) {
      await rejectContent(video._id, video.userId, "video", "nsfw");
      localPathsToCleanup.forEach(p => { if (fs.existsSync(p)) fs.unlinkSync(p); });
      return;
    }

    const mentionRegex = /@(\w+)/g;
    const mentionedUsernames = [];
    let match;
    while ((match = mentionRegex.exec(commentText)) !== null) mentionedUsernames.push(match[1]);
    if (mentionedUsernames.length > 0) {
      const mentionedUsers = await User.find({ userName: { $in: mentionedUsernames } }).select("_id");
      video.mentions = mentionedUsers.map(u => u._id);
    }

    const hashtagRegex = /#(\w+)/g;
    const hashtagNames = [];
    while ((match = hashtagRegex.exec(commentText)) !== null) hashtagNames.push(match[1]);
    if (hashtagNames.length > 0) {
      const hashtagIds = [];
      for (const name of hashtagNames) {
        let hashtag = await HashTag.findOne({ hashTag: name.toLowerCase() });
        if (!hashtag) hashtag = await HashTag.create({ hashTag: name.toLowerCase() });
        hashtagIds.push(hashtag._id);
        await HashTagUsageHistory.findOneAndUpdate({ userId: video.userId, hashTagId: hashtag._id, videoId: video._id }, {}, { upsert: true });
      }
      video.hashtags = hashtagIds;
    }

    const urls = commentText.match(/(https?:\/\/[^\s]+)/g);
    if (urls && urls.length > 0) {
      const linkMetadata = await getLinkMetadata(urls[0]);
      if (linkMetadata) video.linkMetadata = linkMetadata;
    }

    if (reqBody?.battleVideoId) {
      const headVideo = await Video.findById(reqBody.battleVideoId);
      if (headVideo && headVideo.userId.toString() !== video.userId.toString()) {
        headVideo.battleStatus = "active";
        headVideo.challengerId = video.userId;
        headVideo.challengerVideoUrl = video.videoUrl || (video.images && video.images[0]) || "";
        headVideo.challengerVideoUrlMedium = video.videoUrlMedium || (video.images && video.images[0]) || "";
        headVideo.challengerVideoUrlLow = video.videoUrlLow || (video.images && video.images[0]) || "";
        headVideo.challengerVideoImage = video.videoImage;
        headVideo.challengerCaption = video.caption;
        headVideo.battleEndTime = dayjs().add(headVideo.battleDurationHours || 24, "hour").toDate();
        await headVideo.save();
      }
    }

    await video.save();

    // Notifications
    const { sendNotification } = require("../util/notificationHelper");
    const uploader = await User.findById(video.userId);

    if (video.mentions?.length > 0) {
      for (const mId of video.mentions) {
        const mUser = await User.findById(mId);
        if (mUser?.fcmToken) {
          sendNotification({
            userId: mUser._id,
            title: video.isReel ? "You're Mentioned! 📣" : "Video Mention! 📣",
            body: `${uploader.name} mentioned you in a ${video.isReel ? "Reel" : "Video"}.`,
            type: "MENTION",
            contentId: video._id.toString(),
            senderId: uploader._id,
            senderName: uploader.name,
            senderImage: uploader.image || "",
            image: video.videoImage || "",
            ownerId: video.userId,
            fcmToken: mUser.fcmToken,
          });
        }
      }
    }

    const followers = await FollowerFollowing.find({ toUserId: uploader._id }).populate("fromUserId");
    for (const follow of followers) {
      if (follow.fromUserId?.fcmToken) {
        sendNotification({
          userId: follow.fromUserId._id,
          title: video.type === "image_carousel" ? "New Image Reel! 📸" : (video.isReel ? "New Reel! 🎬" : "New Video! 🎥"),
          body: `${uploader.name} just posted a new ${video.type === "image_carousel" ? "Image Reel" : (video.isReel ? "Reel" : "Video")}.`,
          type: "NEW_VIDEO",
          contentId: video._id.toString(),
          senderId: uploader._id,
          senderName: uploader.name,
          senderImage: uploader.image || "",
          image: video.videoImage || "",
          ownerId: video.userId,
          fcmToken: follow.fromUserId.fcmToken,
        });
      }
    }

    video.isProcessing = false;
    await video.save();

    emitProgress(video.userId, video._id, "completed", 100, "Processing completed!");

    localPathsToCleanup.forEach(p => { if (p && fs.existsSync(p)) cleanUpDirectory(p); });
    console.log(`\x1b[32m[Background]\x1b[0m Processing complete for ${video._id}`);

  } catch (err) {
    console.error(`\x1b[31m[Background Error]\x1b[0m`, err);
    if (video) {
      video.isProcessing = false;
      await video.save();
      emitProgress(video.userId, video._id, "failed", 0, "Video processing failed.");
    }
  }
};

exports.transcodeToHLS = transcodeToHLS;
exports.uploadHlsDirectory = uploadHlsDirectory;
exports.cleanUpDirectory = cleanUpDirectory;

