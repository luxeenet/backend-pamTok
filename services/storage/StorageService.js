const fs = require("fs");
const StorageFactory = require("./index");

class StorageService {
    constructor() {
        this.provider = StorageFactory.getProvider();
    }

    /**
     * Upload a file using the current provider.
     * @param {Object} file - Multer file object.
     * @param {string} destination - folder/prefix.
     * @returns {Promise<Object>}
     */
    async uploadFile(file, destination = "") {
        if (!file) {
            throw new Error("No file provided for upload.");
        }

        try {
            const result = await this.provider.uploadFile(file, destination);

            // Cleanup local file if it's NOT the local provider
            // If it's local provider, we might want to keep it in the "storage" folder.
            // However, if it's R2, we definitely want to delete the temp file from disk.
            if (process.env.STORAGE_DRIVER === "r2" && file.path && fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }

            return result;
        } catch (error) {
            // Cleanup on failure
            if (file.path && fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }
            throw error;
        }
    }

    /**
     * Delete a file using the current provider.
     * @param {string} keyOrUrl - File identifier or full URL.
     * @returns {Promise<boolean>}
     */
    async deleteFile(keyOrUrl) {
        if (!keyOrUrl) return false;

        let key = keyOrUrl;
        // If it's a URL, extract the key (path after the base URL)
        if (typeof keyOrUrl === "string" && keyOrUrl.startsWith("http")) {
            const url = new URL(keyOrUrl);
            // key is the pathname without the leading slash
            key = url.pathname.startsWith("/") ? url.pathname.substring(1) : url.pathname;
        }

        return await this.provider.deleteFile(key);
    }

    /**
     * Generate URL for a key.
     * @param {string} key 
     * @returns {string}
     */
    getPublicUrl(key) {
        return this.provider.getPublicUrl(key);
    }

    getOptimizedImageUrl(key, options) {
        return this.provider.getOptimizedImageUrl(key, options);
    }

    getOptimizedVideoUrl(key, options) {
        return this.provider.getOptimizedVideoUrl(key, options);
    }
}

// Singleton instance
module.exports = new StorageService();
