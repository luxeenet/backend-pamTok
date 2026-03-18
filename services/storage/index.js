const LocalStorageProvider = require("./LocalStorageProvider");
const CloudflareR2Provider = require("./CloudflareR2Provider");

/**
 * Storage Factory to get the configured storage provider.
 */
class StorageFactory {
    static getProvider() {
        const driver = process.env.STORAGE_DRIVER || "local";

        switch (driver) {
            case "r2":
                return new CloudflareR2Provider({
                    endpoint: process.env.R2_ENDPOINT,
                    accessKey: process.env.R2_ACCESS_KEY,
                    secretKey: process.env.R2_SECRET_KEY,
                    bucketName: process.env.R2_BUCKET_NAME,
                    publicBaseUrl: process.env.R2_PUBLIC_BASE_URL,
                });

            case "local":
            default:
                return new LocalStorageProvider({
                    storagePath: process.env.LOCAL_STORAGE_PATH || "storage",
                    publicBaseUrl: process.env.LOCAL_PUBLIC_URL,
                });
        }
    }
}

module.exports = StorageFactory;
