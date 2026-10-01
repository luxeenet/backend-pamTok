const sightengine = require("sightengine");
const fs = require("fs");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");

/**
 * Moderation Service
 * Uses Sightengine to detect inappropriate content (nudity, explicit content, violence, weapons).
 */
class ModerationService {
    constructor() {
        // Banned keywords for sensitive content (Balanced YouTube/Standard levels)
        this.bannedKeywords = {
            violence: ["kill", "murder", "suicide", "stab", "dead body", "gore", "blood", "beheading", "torture", "execution", "terrorism"],
            weapons: ["gun", "rifle", "pistol", "explosive", "ammunition", "ak47", "shooting"], // Removed "bomb" and "attack" as they cause false positives
            drugs: ["cocaine", "heroin", "meth", "fentanyl", "drug dealer", "ecstasy", "oxycontin"],
            harassment: ["retard", "nigger", "faggot", "hitler", "nazi", "rape", "sexual assault"],
            // Copyright: cross-platform watermark/domain text indicators
            copyright: [
                "tiktok.com", "vm.tiktok", "posted from tiktok", "originally on tiktok", "reposted from tiktok", "duet with",
                "youtube.com", "youtu.be", "posted from youtube", "originally on youtube",
                "instagram.com", "posted from instagram", "originally on instagram", "ig reel", "insta reel",
                "snapchat.com", "snap.com", "posted from snapchat",
                "facebook.com", "fb.com", "fb.watch", "posted from facebook",
                "twitter.com", "x.com", "t.co", "posted from twitter",
                "pinterest.com", "pin.it", "posted from pinterest"
            ]
        };
    }

    async init() {
        // Sightengine client is initialized dynamically per-request to capture setting changes
        return Promise.resolve();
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
     * Checks if an image is NSFW via Sightengine
     * @param {string} imagePath Full path to the image file
     * @returns {Promise<Object|boolean>} Prediction results if NSFW, else false
     */
    async moderateImage(imagePath) {
        try {
            console.log(`\x1b[36m[Moderation]\x1b[0m Checking image via Sightengine: ${path.basename(imagePath)}`);
            if (!fs.existsSync(imagePath)) {
                console.log(`\x1b[31m[Moderation]\x1b[0m Image not found on disk: ${imagePath}`);
                return false;
            }

            const apiUser = process.env.SIGHTENGINE_USER || (global.settingJSON && global.settingJSON.sightengineUser) || "1692389236";
            const apiSecret = process.env.SIGHTENGINE_SECRET || (global.settingJSON && global.settingJSON.sightengineSecret) || "QgQAPZMLKVJmfzGXxNQzXbUEtGrP2KAA";

            const client = sightengine(apiUser, apiSecret);
            const result = await client.check(["nudity", "weapon", "violence"]).set_file(imagePath);

            if (!result || result.status !== "success") {
                console.warn(`\x1b[33m[Moderation]\x1b[0m Sightengine API request failed or returned error:`, result);
                return false;
            }

            // Extract probability metrics
            const nudityRaw = (result.nudity && result.nudity.raw) || 0;
            const nudityPartial = (result.nudity && result.nudity.partial) || 0;
            const weaponProb = (result.weapon && result.weapon.weapon) || 0;
            const violenceProb = (result.violence && result.violence.prob) || 0;

            console.log(`[Sightengine] Nudity Raw: ${nudityRaw}, Partial: ${nudityPartial}, Weapon: ${weaponProb}, Violence: ${violenceProb}`);

            const threshold = 0.85;
            const reasons = [];
            if (nudityRaw >= threshold) reasons.push(`nudity_raw (${(nudityRaw * 100).toFixed(1)}%)`);
            if (nudityPartial >= threshold) reasons.push(`nudity_partial (${(nudityPartial * 100).toFixed(1)}%)`);
            if (weaponProb >= threshold) reasons.push(`weapon (${(weaponProb * 100).toFixed(1)}%)`);
            if (violenceProb >= threshold) reasons.push(`violence (${(violenceProb * 100).toFixed(1)}%)`);

            if (reasons.length > 0) {
                console.log(`\x1b[31m[Moderation]\x1b[0m NSFW detected: ${reasons.join(", ")}`);
                const maxProb = Math.max(nudityRaw, nudityPartial, weaponProb, violenceProb);
                return {
                    isNSFW: true,
                    predictions: [
                        { className: reasons[0], probability: maxProb }
                    ]
                };
            }

            return false;
        } catch (error) {
            console.error("\x1b[31m[Moderation]\x1b[0m Image analysis error:", error.message);
            return false;
        }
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

            // Extract frames at regular intervals (Maximum of 5 frames per video)
            // Using 224x224 for faster processing
            await new Promise((resolve, reject) => {
                ffmpeg(videoPath)
                    .screenshots({
                        count: 5, // Exactly 5 frames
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

            // PERFORMANCE: Process frames SEQUENTIALLY to prevent memory spikes
            const results = [];
            for (const frame of frames) {
                const framePath = path.join(tempDir, frame);
                const result = await this.moderateImage(framePath);
                results.push(result);
            }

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
