const { S3Client, PutObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { NodeHttpHandler } = require("@smithy/node-http-handler");
const fs = require("fs");
const https = require("https");
const http = require("http");
const StorageProvider = require("./StorageProvider");

class CloudflareR2Provider extends StorageProvider {
    constructor(config) {
        super();
        this.bucketName = config.bucketName;
        this.publicBaseUrl = config.publicBaseUrl;

        this.s3 = new S3Client({
            region: "auto",
            endpoint: config.endpoint,
            forcePathStyle: true,
            credentials: {
                accessKeyId: config.accessKey,
                secretAccessKey: config.secretKey,
            },
            requestHandler: new NodeHttpHandler({
                connectionTimeout: 30000,
                socketTimeout: 30000,
                httpsAgent: new https.Agent({ family: 4 }),
                httpAgent: new http.Agent({ family: 4 }),
            }),
        });
    }

    async uploadFile(file, destination = "") {
        try {
            const fileStream = fs.createReadStream(file.path);
            const key = destination ? `${destination}/${file.filename}` : file.filename;

            const uploadParams = {
                Bucket: this.bucketName,
                Key: key,
                Body: fileStream,
                ContentType: file.mimetype,
                CacheControl: "public, max-age=31536000",
            };

            await this.s3.send(new PutObjectCommand(uploadParams));

            // Since it's uploaded to R2, we can (and should) delete the local temp file
            // if we are using the diskStorage approach.
            // But we will handle cleanup in the Service layer to kept providers pure.

            return {
                success: true,
                key: key,
                url: this.getPublicUrl(key),
                provider: "r2",
            };
        } catch (error) {
            console.error("CloudflareR2Provider upload error:", error);
            throw error;
        }
    }

    async deleteFile(key) {
        try {
            const deleteParams = {
                Bucket: this.bucketName,
                Key: key,
            };
            await this.s3.send(new DeleteObjectCommand(deleteParams));
            return true;
        } catch (error) {
            console.error("CloudflareR2Provider delete error:", error);
            return false;
        }
    }

    getPublicUrl(key) {
        // CDN URL + Key
        return `${this.publicBaseUrl}/${key}`;
    }

    getOptimizedImageUrl(key, options = {}) {
        const params = [];
        if (options.width) params.push(`width=${options.width}`);
        if (options.height) params.push(`height=${options.height}`);
        if (options.quality) params.push(`quality=${options.quality}`);
        params.push("format=auto"); // auto format (WebP/AVIF)
        
        const paramString = params.join(",");
        return `${this.publicBaseUrl}/cdn-cgi/image/${paramString}/${key}`;
    }

    getOptimizedVideoUrl(key, options = {}) {
        const params = ["mode=video"];
        if (options.width) params.push(`width=${options.width}`);
        if (options.height) params.push(`height=${options.height}`);
        if (options.quality) params.push(`quality=${options.quality}`);
        
        const paramString = params.join(",");
        return `${this.publicBaseUrl}/cdn-cgi/media/${paramString}/${key}`;
    }
}

module.exports = CloudflareR2Provider;
