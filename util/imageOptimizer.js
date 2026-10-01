const ffmpeg = require("fluent-ffmpeg");
const fs = require("fs");
const path = require("path");

/**
 * Optimizes an image: resizes to max width of 720px and reduces quality to save space.
 * Overwrites the original file with the optimized version.
 * @param {string} filePath - Absolute or relative path to the image file.
 * @returns {Promise<string>} - Resolves with the filepath when optimization is complete.
 */
function optimizeImage(filePath) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(filePath)) {
            return reject(new Error(`File not found: ${filePath}`));
        }

        const ext = path.extname(filePath);
        const tempPath = path.join(path.dirname(filePath), `opt_temp_${Date.now()}_${Math.floor(Math.random() * 1000)}${ext}`);

        // scale down to maximum 720px width (preserving aspect ratio)
        // -q:v 8 is around 50-60% quality which is medium/low and saves a lot of space
        ffmpeg(filePath)
            .outputOptions([
                "-vf scale='min(720,iw)':-2",
                "-q:v 8"
            ])
            .on("end", () => {
                try {
                    // Replace original file with optimized one
                    fs.unlinkSync(filePath);
                    fs.renameSync(tempPath, filePath);
                    resolve(filePath);
                } catch (err) {
                    reject(err);
                }
            })
            .on("error", (err) => {
                // Cleanup temp file if failed
                if (fs.existsSync(tempPath)) {
                    try { fs.unlinkSync(tempPath); } catch (_) { }
                }
                reject(err);
            })
            .save(tempPath);
    });
}

module.exports = { optimizeImage };
