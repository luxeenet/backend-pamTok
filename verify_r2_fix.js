const StorageFactory = require("./services/storage/index");
const CloudflareR2Provider = require("./services/storage/CloudflareR2Provider");
const dotenv = require("dotenv");
dotenv.config();

try {
    console.log("Testing CloudflareR2Provider instantiation...");

    // Set environment variable to force R2 driver for testing
    process.env.STORAGE_DRIVER = "r2";

    const provider = StorageFactory.getProvider();

    if (provider instanceof CloudflareR2Provider) {
        console.log("SUCCESS: CloudflareR2Provider correctly instantiated.");
        console.log("Endpoint:", provider.s3.config.endpoint());
        console.log("Region:", provider.s3.config.region());
    } else {
        console.error("FAILURE: Provider is not an instance of CloudflareR2Provider");
        process.exit(1);
    }
} catch (error) {
    console.error("ERROR during verification:", error);
    process.exit(1);
}
