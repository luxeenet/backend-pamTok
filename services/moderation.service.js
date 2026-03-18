const nsfw = require("nsfwjs");
let tf;
try {
    // Attempt to use the faster native node backend if available
    tf = require("@tensorflow/tfjs-node");
    console.log("\x1b[36m[Moderation]\x1b[0m Using TensorFlow.js Node.js (Native) backend.");
} catch (e) {
    // Fallback to pure JS backend
    tf = require("@tensorflow/tfjs");
    console.log("\x1b[33m[Moderation]\x1b[0m TensorFlow.js Node.js backend not found, falling back to CPU/WASM.");
}
const fs = require("fs");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");

/**
 * Moderation Service
 * Uses NSFWJS (TensorFlow.js) to detect inappropriate content.
 */
class ModerationService {
    constructor() {
        this.model = null;
        // Banned keywords for sensitive content (Balanced YouTube/Standard levels)
        this.bannedKeywords = {
            violence: ["kill", "murder", "suicide", "stab", "dead body", "gore", "blood", "beheading", "torture", "execution", "terrorism"],
            weapons: ["gun", "rifle", "pistol", "explosive", "ammunition", "ak47", "shooting"], // Removed "bomb" and "attack" as they cause false positives
            drugs: ["cocaine", "heroin", "meth", "fentanyl", "drug dealer", "ecstasy", "oxycontin"],
            harassment: ["retard", "nigger", "faggot", "hitler", "nazi", "rape", "sexual assault"]
        };
    }

    async init() {
        if (!this.model) {
            console.log("\x1b[36m[Moderation]\x1b[0m Initializing NSFW check...");
            try {
                // Check if tf is loaded
                if (!tf || !tf.version) {
                    throw new Error("TensorFlow.js (tfjs) is not loaded. Please install @tensorflow/tfjs");
                }
                console.log("\x1b[36m[Moderation]\x1b[0m Loading NSFW model...");
                this.model = await nsfw.load();
                console.log("\x1b[32m[Moderation]\x1b[0m NSFW model loaded successfully.");
            } catch (err) {
                console.error("\x1b[31m[Moderation]\x1b[0m Failed to load NSFW model:", err.message);
                console.log("\x1b[33m[Moderation]\x1b[0m Tip: Ensure nsfwjs and @tensorflow/tfjs are installed.");
            }
        }
    }

    /**
     * Checks if text contains sensitive keywords
     * @param {string} text Caption or tags to analyze
     * @returns {Object|false} Match details or false
     */
    moderateText(text) {
        if (!text) return false;
        const lowerText = text.toLowerCase();
        const matches = [];

        for (const [category, keywords] of Object.entries(this.bannedKeywords)) {
            const found = keywords.filter(kw => {
                // Regex for whole word matching to avoid false positives
                const regex = new RegExp(`\\b${kw}\\b`, "gi");
                return regex.test(lowerText);
            });
            if (found.length > 0) {
                matches.push({ category, keywords: found });
            }
        }

        if (matches.length > 0) {
            console.log(`\x1b[31m[Moderation]\x1b[0m Sensitive text detected:`,
                matches.map(m => `${m.category} (${m.keywords.join(", ")})`).join(" | ")
            );
            return matches;
        }
        return false;
    }

    /**
     * Checks if an image is NSFW
     * @param {string} imagePath Full path to the image file
     * @returns {Promise<Object|boolean>} Prediction results if NSFW, else false
     */
    async moderateImage(imagePath) {
        try {
            console.log(`\x1b[36m[Moderation]\x1b[0m Checking image: ${path.basename(imagePath)}`);
            if (!this.model) await this.init();
            if (!this.model) {
                console.log("\x1b[33m[Moderation]\x1b[0m Model not loaded, skipping check.");
                return false;
            }

            if (!fs.existsSync(imagePath)) {
                console.log(`\x1b[31m[Moderation]\x1b[0m Image not found on disk: ${imagePath}`);
                return false;
            }

            const buffer = fs.readFileSync(imagePath);

            let imageTensor;
            // 1. Try native TensorFlow.js decoding (requires tfjs-node)
            if (tf.node && tf.node.decodeImage) {
                imageTensor = tf.node.decodeImage(buffer, 3);
            } else {
                // 2. Fallback: Use FFmpeg to get raw pixels (Pure JS/FFmpeg approach)
                console.log("\x1b[36m[Moderation]\x1b[0m tf.node.decodeImage missing, using FFmpeg fallback...");
                imageTensor = await this._decodeImageWithFFmpeg(imagePath);
            }

            if (!imageTensor) {
                throw new Error("Failed to decode image into tensor.");
            }

            const predictions = await this.model.classify(imageTensor);
            imageTensor.dispose();

            // Thresholds for banning content - YouTube Standard (Balanced)
            // INCREASED to 0.85 to reduce false positives as requested
            const thresholds = {
                "Porn": 0.85,
                "Hentai": 0.85,
                //"Sexy":0.85
            };

            const nsfwMatches = predictions.filter(p =>
                thresholds[p.className] && p.probability > thresholds[p.className]
            );

            const isNSFW = nsfwMatches.length > 0;
            if (isNSFW) {
                console.log(`\x1b[31m[Moderation]\x1b[0m NSFW detected in ${path.basename(imagePath)}:`,
                    nsfwMatches.map(m => `${m.className} (${(m.probability * 100).toFixed(1)}%)`).join(", ")
                );
                return { isNSFW: true, predictions: nsfwMatches };
            }

            return false;
        } catch (error) {
            console.error("\x1b[31m[Moderation]\x1b[0m Image analysis error:", error.message);
            return false;
        }
    }

    /**
     * Decoding fallback using FFmpeg to extract raw RGB bytes
     * @private
     */
    async _decodeImageWithFFmpeg(imagePath) {
        return new Promise((resolve, reject) => {
            // 1. Get dimensions using ffprobe
            ffmpeg.ffprobe(imagePath, (err, metadata) => {
                if (err) return reject(new Error("FFprobe failed: " + err.message));

                const videoStream = metadata.streams.find(s => s.codec_type === "video");
                if (!videoStream) return reject(new Error("No image stream found"));

                const { width, height } = videoStream;
                const bufferSize = width * height * 3;
                const buffer = Buffer.alloc(bufferSize);
                let offset = 0;

                // 2. Extract raw RGB24 data
                const process = ffmpeg(imagePath)
                    .outputOptions([
                        "-f rawvideo",
                        "-pix_fmt rgb24",
                        "-vframes 1"
                    ])
                    .on("error", (err) => reject(new Error("FFmpeg raw extraction failed: " + err.message)))
                    .pipe();

                process.on("data", (chunk) => {
                    if (offset + chunk.length <= bufferSize) {
                        chunk.copy(buffer, offset);
                        offset += chunk.length;
                    }
                });

                process.on("end", () => {
                    try {
                        // Convert buffer to 3D Tensor [height, width, 3]
                        const tensor = tf.tensor3d(new Uint8Array(buffer), [height, width, 3], "int32");
                        resolve(tensor);
                    } catch (err) {
                        reject(err);
                    }
                });
            });
        });
    }

    /**
     * Checks if a video is NSFW by extracting and analyzing frames
     * @param {string} videoPath Full path to the video file
     * @returns {Promise<boolean>} True if NSFW detected in any frame
     */
    async moderateVideo(videoPath) {
        let tempDir = null;
        try {
            console.log(`\x1b[36m[Moderation]\x1b[0m moderateVideo called for: ${videoPath}`);
            if (!fs.existsSync(videoPath)) {
                console.log(`\x1b[31m[Moderation]\x1b[0m Video file not found: ${videoPath}`);
                return false;
            }

            console.log(`\x1b[36m[Moderation]\x1b[0m Starting video scan: ${path.basename(videoPath)}`);

            // Create a temporary directory for frames
            tempDir = path.join(path.dirname(videoPath), "nsfw_temp_" + Date.now());
            if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

            // Extract frames at regular intervals (Balanced count for YouTube standard)
            // Using 224x224 (Native NSFWJS size) for faster processing
            await new Promise((resolve, reject) => {
                ffmpeg(videoPath)
                    .screenshots({
                        count: 8, // Increased count slightly for better consensus coverage
                        folder: tempDir,
                        filename: "frame-%i.jpg",
                        size: "224x224"
                    })
                    .on("end", resolve)
                    .on("error", (err) => {
                        console.error("[Moderation] FFmpeg error:", err.message);
                        resolve(); // Resolve anyway to cleanup
                    });
            });

            const frames = fs.readdirSync(tempDir);

            // PERFORMANCE: Process all frames in PARALLEL
            const results = await Promise.all(frames.map(frame => {
                const framePath = path.join(tempDir, frame);
                return this.moderateImage(framePath);
            }));

            // CONSENSUS LOGIC (SIE 3.0): Reduce false positives
            // Rules: 
            // 1. One frame > 0.95 (Extremely high confidence) -> BAN
            // 2. Multiple frames (>= 2) > 0.85 (Medium confidence) -> BAN

            let highConfMatches = 0;
            let medConfMatches = 0;

            results.forEach(res => {
                if (res && res.isNSFW) {
                    const maxProb = Math.max(...res.predictions.map(p => p.probability));
                    if (maxProb > 0.95) highConfMatches++;
                    if (maxProb > 0.85) medConfMatches++;
                }
            });

            const isNSFW = highConfMatches >= 1 || medConfMatches >= 2;

            if (isNSFW) {
                console.log(`\x1b[31m[Moderation]\x1b[0m Video ${path.basename(videoPath)} BANNED. [HighConf: ${highConfMatches}, MedConf: ${medConfMatches}]`);
            } else {
                console.log(`\x1b[32m[Moderation]\x1b[0m Video ${path.basename(videoPath)} passed moderation. [HighConf: ${highConfMatches}, MedConf: ${medConfMatches}]`);
            }

            // Cleanup frames
            for (const frame of frames) {
                const fPath = path.join(tempDir, frame);
                if (fs.existsSync(fPath)) fs.unlinkSync(fPath);
            }
            if (fs.existsSync(tempDir)) fs.rmdirSync(tempDir);

            return isNSFW;
        } catch (error) {
            console.error("\x1b[31m[Moderation]\x1b[0m Video analysis error:", error.message);
            // If cleanup failed
            if (tempDir && fs.existsSync(tempDir)) {
                try { fs.rmdirSync(tempDir, { recursive: true }); } catch (e) { }
            }
            return false;
        }
    }
}

module.exports = new ModerationService();
