/**
 * @interface StorageProvider
 * Abstract base class for storage providers.
 */
class StorageProvider {
    /**
     * Upload a file to the storage provider.
     * @param {Object} file - The file object (from multer).
     * @param {string} destination - The destination path/key in storage.
     * @returns {Promise<Object>} - Information about the uploaded file (url, key, etc).
     */
    async uploadFile(file, destination) {
        throw new Error("Method 'uploadFile()' must be implemented.");
    }

    /**
     * Delete a file from the storage provider.
     * @param {string} key - The file identifier or path.
     * @returns {Promise<boolean>} - Success of deletion.
     */
    async deleteFile(key) {
        throw new Error("Method 'deleteFile()' must be implemented.");
    }

    /**
     * Generate a public URL for a given file key.
     * @param {string} key - The file identifier or path.
     * @returns {string} - The public URL.
     */
    getPublicUrl(key) {
        throw new Error("Method 'getPublicUrl()' must be implemented.");
    }

    getOptimizedImageUrl(key, options) {
        return this.getPublicUrl(key);
    }

    getOptimizedVideoUrl(key, options) {
        return this.getPublicUrl(key);
    }
}

module.exports = StorageProvider;
