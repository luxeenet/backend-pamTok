const ffmpeg = require("fluent-ffmpeg");
const path = require("path");
const fs = require("fs");
const Video = require("../models/video.model");
const Post = require("../models/post.model");
const InterestCategory = require("../models/interestCategory.model");
const HashTag = require("../models/hashTag.model");
const translate = require("google-translate-api-x");
const mobilenet = require("@tensorflow-models/mobilenet");
let tf;
try {
    tf = require("@tensorflow/tfjs-node");
} catch (e) {
    // If tfjs-node is missing, some visual classification features (like decodeImage) will be limited.
    console.warn("\x1b[33m[AI-Classifier]\x1b[0m TensorFlow Node.js backend not found. Visual analysis may be limited.");
}

/**
 * AI Classification Service
 * Analyzes video/post metadata and media content to automatically assign categories.
 * Supports multi-language translation and visual scene detection.
 */
class AIClassificationService {
    constructor() {
        this.categories = [];
        this.visualModel = null;
    }

    async init() {
        try {
            this.categories = await InterestCategory.find({ isActive: true });
            console.log(`[AI-Classifier] Initialized with ${this.categories.length} categories.`);

            // Lazy load visual model
            if (!this.visualModel) {
                console.log("[AI-Classifier] Loading Visual Model (MobileNet)...");
                this.visualModel = await mobilenet.load();
                console.log("[AI-Classifier] Visual Model loaded.");
            }
        } catch (error) {
            console.error("[AI-Classifier] Initialization Error:", error);
        }
    }

    /**
     * Main entry point for classification
     */
    async classifyContent(contentId, type = "video") {
        try {
            if (this.categories.length === 0 || !this.visualModel) await this.init();

            const Model = type === "video" ? Video : Post;
            const content = await Model.findById(contentId).populate("hashTagId");
            if (!content) {
                console.log(`[AI-Classifier] Error: Content not found for ID ${contentId} (${type})`);
                return;
            }

            console.log(`\x1b[36m[AI-Classifier]\x1b[0m Analyzing ${type}: ${contentId}`);

            // 1. Multilingual Metadata Analysis
            const metadataScore = await this.analyzeMetadata(content);

            // 2. Media Analysis (Audio/Visual)
            let mediaScore = new Map();
            if (type === "video") {
                mediaScore = await this.analyzeVideoMedia(content);
            }

            // 3. Final Decision
            const finalCategory = await this.calculateBestCategory(metadataScore, mediaScore, content);

            if (finalCategory) {
                content.categoryId = finalCategory._id;
                content.autoClassified = true;
                await content.save();
                console.log(`\x1b[32m[AI-Classifier]\x1b[0m Assigned category: \x1b[1m${finalCategory.name}\x1b[0m`);
            } else {
                console.log(`\x1b[33m[AI-Classifier]\x1b[0m Warning: No category match found.`);
            }
        } catch (error) {
            console.error(`[AI-Classifier] Error classifying ${type}:`, error);
        }
    }

    async analyzeMetadata(content) {
        const scoreMap = new Map();
        let caption = (content.caption || "").trim();
        const tags = content.hashTagId || [];

        // --- MULTILINGUAL TRANSLATION ---
        if (caption.length > 3) {
            try {
                console.log(`[AI-Classifier] Translating caption: "${caption}"`);
                const res = await translate(caption, { to: 'en', autoCorrect: true });
                if (res && res.text) {
                    console.log(`[AI-Classifier] Translated to: "${res.text}"`);
                    caption = res.text.toLowerCase();
                }
            } catch (err) {
                console.warn("[AI-Classifier] Translation failed, using original text.", err.message);
                caption = caption.toLowerCase();
            }
        } else {
            caption = caption.toLowerCase();
        }

        this.categories.forEach(cat => {
            let score = 0;
            const catName = cat.name.toLowerCase();
            const keywords = cat.keywords || [];

            // 1. Keyword matching in translated caption
            if (caption.includes(catName)) score += 60;
            keywords.forEach(kw => {
                if (caption.includes(kw.toLowerCase())) score += 40;
            });

            // 2. Keyword matching in hashtags
            tags.forEach(tag => {
                const tagName = tag.hashTag.toLowerCase();
                if (tagName.includes(catName)) score += 100;

                // Match against dynamic keywords
                keywords.forEach(kw => {
                    if (tagName.includes(kw.toLowerCase())) score += 80;
                });
            });

            scoreMap.set(cat._id.toString(), score);
        });

        return scoreMap;
    }

    async analyzeVideoMedia(video) {
        const scoreMap = new Map();

        // --- VISUAL ANALYSIS (MobileNet) ---
        // We look for the videoImage (thumbnail) as it's a good representation of the scene
        // If not available, we try to use the raw video (though that's slower)
        const thumbPath = video.videoImage ? path.resolve(__dirname, "../../", video.videoImage) : null;

        if (thumbPath && fs.existsSync(thumbPath)) {
            try {
                console.log(`[AI-Classifier] Running Visual check on: ${path.basename(thumbPath)}`);
                const imageBuffer = fs.readFileSync(thumbPath);
                const tfImage = tf.node.decodeImage(imageBuffer, 3);

                const predictions = await this.visualModel.classify(tfImage);
                tfImage.dispose();

                console.log(`[AI-Classifier] Visual Predictions: ${predictions.slice(0, 3).map(p => `${p.className}(${(p.probability * 100).toFixed(0)}%)`).join(", ")}`);

                // Map visual predictions to categories DYNAMICALLY
                this.categories.forEach(cat => {
                    const catName = cat.name.toLowerCase();
                    const keywords = cat.keywords || [];
                    let visualScore = 0;

                    predictions.forEach(p => {
                        const className = p.className.toLowerCase();
                        const prob = p.probability;

                        // Check for direct name match or keyword match
                        if (className.includes(catName)) visualScore += prob * 150;

                        keywords.forEach(kw => {
                            if (className.includes(kw.toLowerCase())) {
                                visualScore += prob * 120; // Targeted visual match
                            }
                        });
                    });

                    if (visualScore > 0) {
                        scoreMap.set(cat._id.toString(), (scoreMap.get(cat._id.toString()) || 0) + visualScore);
                    }
                });
            } catch (err) {
                console.error("[AI-Classifier] Visual Analysis failed:", err.message);
            }
        }

        // --- AUDIO METADATA FALLBACK ---
        const videoPath = path.resolve(__dirname, "../../", video.videoUrl);
        if (fs.existsSync(videoPath)) {
            await new Promise((resolve) => {
                ffmpeg.ffprobe(videoPath, (err, metadata) => {
                    if (!err) {
                        const audioStream = metadata.streams.find(s => s.codec_type === "audio");
                        if (audioStream) {
                            const musicCat = this.categories.find(c => c.name === "Music");
                            if (musicCat) scoreMap.set(musicCat._id.toString(), (scoreMap.get(musicCat._id.toString()) || 0) + 40);
                        }
                    }
                    resolve();
                });
            });
        }

        return scoreMap;
    }

    async calculateBestCategory(metadataScore, mediaScore, content) {
        let bestCat = null;
        let maxScore = -1;

        this.categories.forEach(cat => {
            const id = cat._id.toString();
            // Combined weighted score
            const score = (metadataScore.get(id) || 0) * 1.2 + (mediaScore.get(id) || 0);

            if (score > maxScore) {
                maxScore = score;
                bestCat = cat;
            }
        });

        // --- DYNAMIC FALLBACK: RECENT CATEGORY HINT ---
        if (maxScore < 40 && content.userId) {
            console.log(`[AI-Classifier] Low confidence (${maxScore.toFixed(0)}), checking user history...`);
            const hintCatId = await this.getRecentCategoryHint(content.userId);
            if (hintCatId) {
                const hintCat = this.categories.find(c => c._id.toString() === hintCatId.toString());
                if (hintCat) {
                    console.log(`[AI-Classifier] Using hint from recent history: ${hintCat.name}`);
                    return hintCat;
                }
            }
        }

        return maxScore >= 30 ? bestCat : null;
    }

    async getRecentCategoryHint(userId) {
        try {
            // Find 5 most recent classified videos by this user
            const recentVideos = await Video.find({ userId, autoClassified: true })
                .sort({ createdAt: -1 })
                .limit(5)
                .select("categoryId");

            if (recentVideos.length === 0) return null;

            // Count occurrences
            const counts = {};
            recentVideos.forEach(v => {
                if (v.categoryId) {
                    counts[v.categoryId] = (counts[v.categoryId] || 0) + 1;
                }
            });

            // Return the most frequent category
            return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
        } catch (e) {
            return null;
        }
    }
}

module.exports = new AIClassificationService();
