const mongoose = require("mongoose");
const ffmpeg = require("fluent-ffmpeg");
const Video = require("./models/video.model");

async function migrate() {
  try {
    const mongoUri = "mongodb://pamtok:ka1ko2nko3@127.0.0.1:27017/pamtok_db?authSource=admin";
    console.log("Connecting to Database...");
    await mongoose.connect(mongoUri);
    console.log("Connected to database successfully.");

    const videos = await Video.find({
      $or: [
        { aspectRatio: { $exists: false } },
        { aspectRatio: 0 },
        { aspectRatio: null }
      ],
      videoUrl: { $exists: true, $ne: "" }
    });

    console.log(`Found ${videos.length} videos without aspect ratio. Probing metadata...`);

    for (let i = 0; i < videos.length; i++) {
      const video = videos[i];
      let videoPath = video.videoUrl;

      // Handle relative file paths on local storage
      if (!videoPath.startsWith("http")) {
        videoPath = `./${videoPath}`;
      }

      try {
        const metadata = await new Promise((resolve, reject) => {
          ffmpeg.ffprobe(videoPath, (err, meta) => {
            if (err) reject(err);
            else resolve(meta);
          });
        });

        const videoStream = metadata.streams?.find(s => s.codec_type === "video");
        if (videoStream) {
          const width = videoStream.width || 0;
          const height = videoStream.height || 0;
          if (width > 0 && height > 0) {
            video.width = width;
            video.height = height;
            video.aspectRatio = width / height;
            await video.save();
            console.log(`[${i + 1}/${videos.length}] Migrated: ${video.caption || "Video"} (${width}x${height}, ratio: ${video.aspectRatio})`);
          }
        }
      } catch (err) {
        console.error(`[${i + 1}/${videos.length}] Failed to probe ${videoPath}: ${err.message}`);
      }
    }

    console.log("All existing videos migrated successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
}

migrate();
