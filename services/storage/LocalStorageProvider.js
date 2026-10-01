const fs = require("fs");
const path = require("path");
const StorageProvider = require("./StorageProvider");

class LocalStorageProvider extends StorageProvider {
    constructor(config) {
        super();
        this.storagePath = config.storagePath || "storage";
        this.publicBaseUrl = config.publicBaseUrl;

        // Ensure storage directory exists
        if (!fs.existsSync(this.storagePath)) {
            fs.mkdirSync(this.storagePath, { recursive: true });
        }
    }

    async uploadFile(file, destination = "") {
        // If multer already saved it to the destination, we just return the url
        // Usually, multer.diskStorage is used to save it to "storage/"
        // So 'file.filename' is what we care about.

        const key = file.filename;
        const url = this.getPublicUrl(key);

        return {
            success: true,
            key: key,
            url: url,
            provider: "local",
        };
    }

    async deleteFile(key) {
        try {
            const filePath = path.join(this.storagePath, key);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                return true;
            }
            return false;
        } catch (error) {
            console.error("LocalStorageProvider delete error:", error);
            return false;
        }
    }

    getPublicUrl(key) {
        // Combine base URL with key
        return `${this.publicBaseUrl}/${key}`;
     }

     getOptimizedImageUrl(key, options) {
         return this.getPublicUrl(key);
     }

     getOptimizedVideoUrl(key, options) {
         return this.getPublicUrl(key);
     }
}

module.exports = LocalStorageProvider;
