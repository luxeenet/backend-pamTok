const { GoogleGenerativeAI } = require("@google/generative-ai");
const path = require("path");
const fs = require("fs");

/**
 * Copyright Detection Service — powered by Gemini Flash (free tier)
 *
 * Sends extracted video frames to Gemini's vision model to detect
 * watermarks and logos from competitor platforms (TikTok, YouTube,
 * Instagram, Snapchat, Facebook, Twitter/X, Pinterest).
 *
 * Uses gemini-2.0-flash-lite (free tier, generous RPM/RPD quota).
 * Falls back gracefully if rate limited or API key is missing.
 */
class CopyrightDetectionService {
    constructor() {
        this.apiKey = process.env.GEMINI_API_KEY || null;
        this.model = null;
        this.init();
    }

    init() {
        if (!this.apiKey) {
            console.warn("\x1b[33m[Copyright]\x1b[0m GEMINI_API_KEY not set. Copyright visual detection is disabled.");
            return;
        }
        try {
            const genAI = new GoogleGenerativeAI(this.apiKey);
            this.model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });
            console.log("\x1b[32m[Copyright]\x1b[0m Gemini Flash model initialized for copyright detection.");
        } catch (err) {
            console.error("\x1b[31m[Copyright]\x1b[0m Failed to initialize Gemini:", err.message);
        }
    }

    /**
     * Analyze a single image frame with Gemini Vision for copyright logos.
     * @param {string} framePath Absolute path to the frame JPEG
     * @returns {Promise<{detected: boolean, brand: string, confidence: string}|false>}
     */
    async detectFromFrame(framePath) {
        if (!this.model) return false;

        try {
            const imageBuffer = fs.readFileSync(framePath);
            const base64Image = imageBuffer.toString("base64");

            const prompt = `You are a content moderation AI. Analyze this image for watermarks or logos from social media platforms.

Check if the image contains any visible watermark, UI element, logo, or username overlay from these platforms:
TikTok, Instagram, YouTube, Snapchat, Facebook, Twitter, X, Pinterest, Likee, Triller, Kwai, Reels, Reddit, LinkedIn.

Respond ONLY with a JSON object in this exact format, nothing else:
{
  "detected": true or false,
  "brand": "the platform name if detected, else null",
  "reason": "very brief description of what was detected"
}

Only set "detected" to true if you are confident (above 80% certainty) that a platform watermark or logo is visible. Ignore general social media content — only flag VISIBLE PLATFORM WATERMARKS like the TikTok @username watermark, YouTube play button, Instagram logo, etc.`;

            const result = await this.model.generateContent([
                prompt,
                {
                    inlineData: {
                        mimeType: "image/jpeg",
                        data: base64Image,
                    },
                },
            ]);

            const text = result.response.text().trim();

            // Extract JSON from the response
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                console.warn(`\x1b[33m[Copyright]\x1b[0m Unexpected Gemini response for ${path.basename(framePath)}: ${text.slice(0, 100)}`);
                return false;
            }

            const parsed = JSON.parse(jsonMatch[0]);

            if (parsed.detected === true && parsed.brand) {
                console.log(`\x1b[31m[Copyright]\x1b[0m ${parsed.brand} detected in ${path.basename(framePath)} — ${parsed.reason}`);
                return { detected: true, brand: parsed.brand, confidence: "high" };
            }

            return false;
        } catch (err) {
            // Handle rate limiting and invalid keys gracefully — let the video pass if API is unavailable
            if (err.message && (
                err.message.includes("429") ||
                err.message.includes("quota") ||
                err.message.includes("RESOURCE_EXHAUSTED") ||
                err.message.includes("API key expired") ||
                err.message.includes("API_KEY_INVALID")
            )) {
                console.warn(`\x1b[33m[Copyright]\x1b[0m Gemini API unavailable (Rate Limit / Key Expired) — skipping frame (video will pass).`);
                return false;
            }
            console.error(`\x1b[31m[Copyright]\x1b[0m Frame analysis error (${path.basename(framePath)}):`, err.message);
            return false;
        }
    }

    /**
     * Analyze a list of frames and return the first detected brand.
     * Samples every other frame to conserve API quota.
     * @param {string[]} framePaths Array of absolute paths to frame images
     * @returns {Promise<{detected: boolean, brand: string}|false>}
     */
    async detectFromFrames(framePaths) {
        // Sample every 2nd frame to conserve free-tier API quota
        // (e.g. 8 frames → check frames 1, 3, 5, 7 = 4 API calls)
        const framesToCheck = framePaths.filter((_, i) => i % 2 === 0);

        for (const framePath of framesToCheck) {
            if (!fs.existsSync(framePath)) continue;
            const result = await this.detectFromFrame(framePath);
            if (result && result.detected) return result;
        }
        return false;
    }

    /**
     * Check caption/text for explicit brand cross-post markers.
     * Catches watermark text like "Originally posted on TikTok", "tiktok.com/@user", etc.
     * @param {string} text Caption or description text
     * @returns {{detected: boolean, brand: string}|false}
     */
    detectFromText(text) {
        if (!text) return false;
        const lower = text.toLowerCase();

        const textSignatures = {
            TikTok: ["tiktok", "tiktok.com", "vm.tiktok", "posted from tiktok", "originally on tiktok", "reposted from tiktok", "duet with"],
            YouTube: ["youtube.com", "youtu.be", "posted from youtube", "originally on youtube", "reposted from youtube"],
            Instagram: ["instagram.com", "@instagram", "posted from instagram", "originally on instagram", "reposted from instagram", "ig reel", "insta reel"],
            Snapchat: ["snapchat.com", "snap.com", "posted from snapchat"],
            Facebook: ["facebook.com", "fb.com", "fb.watch", "posted from facebook"],
            Twitter: ["twitter.com", "t.co", "x.com", "posted from twitter"],
            Pinterest: ["pinterest.com", "pin.it", "posted from pinterest"],
        };

        for (const [brand, keywords] of Object.entries(textSignatures)) {
            if (keywords.some(kw => lower.includes(kw))) {
                console.log(`\x1b[33m[Copyright]\x1b[0m ${brand} cross-post marker detected in text: "${text.slice(0, 80)}"`);
                return { detected: true, brand };
            }
        }

        return false;
    }
}

module.exports = new CopyrightDetectionService();
