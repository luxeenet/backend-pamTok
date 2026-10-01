const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const StorageService = require("./storage/StorageService");

const FINGERPRINT_FILE = path.join(__dirname, "../storage/last_backup_fingerprint.json");
const BACKUP_TEMP_DIR = path.join(__dirname, "../storage/tmp_backup");

class BackupService {
    /**
     * Compute a fingerprint of the current database state
     */
    async getDatabaseFingerprint() {
        const db = mongoose.connection.db;
        if (!db) {
            throw new Error("Database connection not established");
        }

        const collections = await db.listCollections().toArray();
        const fingerprint = {};

        for (const col of collections) {
            const name = col.name;
            // Skip system collections or index collections
            if (name.startsWith("system.")) continue;

            const collection = db.collection(name);
            const count = await collection.countDocuments();

            // Try to find the latest updatedAt or createdAt or default to _id
            const latestDoc = await collection.findOne(
                {},
                {
                    projection: { updatedAt: 1, createdAt: 1, _id: 1 },
                    sort: { updatedAt: -1, createdAt: -1, _id: -1 }
                }
            );

            let lastTime = 0;
            if (latestDoc) {
                if (latestDoc.updatedAt) {
                    lastTime = new Date(latestDoc.updatedAt).getTime();
                } else if (latestDoc.createdAt) {
                    lastTime = new Date(latestDoc.createdAt).getTime();
                } else if (latestDoc._id) {
                    // Extract timestamp from ObjectId
                    lastTime = latestDoc._id.getTimestamp().getTime();
                }
            }

            fingerprint[name] = { count, lastTime };
        }

        return fingerprint;
    }

    /**
     * Save the database fingerprint to a persistent local file
     */
    saveFingerprint(fingerprint) {
        try {
            const dir = path.dirname(FINGERPRINT_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(FINGERPRINT_FILE, JSON.stringify(fingerprint, null, 2), "utf8");
        } catch (error) {
            console.error("[BackupService] Error saving fingerprint:", error);
        }
    }

    /**
     * Load the saved fingerprint from disk
     */
    loadFingerprint() {
        try {
            if (fs.existsSync(FINGERPRINT_FILE)) {
                const data = fs.readFileSync(FINGERPRINT_FILE, "utf8");
                return JSON.parse(data);
            }
        } catch (error) {
            console.error("[BackupService] Error loading fingerprint:", error);
        }
        return null;
    }

    /**
     * Check if the database has changed since the last backup
     */
    async hasChanges(currentFingerprint) {
        const lastFingerprint = this.loadFingerprint();
        if (!lastFingerprint) {
            return true; // No previous backup found
        }

        const currentKeys = Object.keys(currentFingerprint);
        const lastKeys = Object.keys(lastFingerprint);

        if (currentKeys.length !== lastKeys.length) {
            return true;
        }

        for (const key of currentKeys) {
            if (!lastFingerprint[key]) {
                return true;
            }
            if (currentFingerprint[key].count !== lastFingerprint[key].count) {
                return true;
            }
            if (currentFingerprint[key].lastTime !== lastFingerprint[key].lastTime) {
                return true;
            }
        }

        return false;
    }

    /**
     * Perform the actual backup, compress it, upload to R2, and clean up
     */
    async runBackup(force = false) {
        try {
            console.log("[BackupService] Checking database state...");
            const currentFingerprint = await this.getDatabaseFingerprint();

            const changesDetected = await this.hasChanges(currentFingerprint);
            if (!changesDetected && !force) {
                console.log("[BackupService] No updates detected in database. Skipping backup.");
                return { success: true, skipped: true };
            }

            console.log("[BackupService] Updates detected. Starting backup...");

            // Create temporary folder if it doesn't exist
            if (!fs.existsSync(BACKUP_TEMP_DIR)) {
                fs.mkdirSync(BACKUP_TEMP_DIR, { recursive: true });
            }

            const db = mongoose.connection.db;
            const collections = await db.listCollections().toArray();
            const backupData = {};

            // Export all collection documents
            for (const col of collections) {
                const name = col.name;
                if (name.startsWith("system.")) continue;
                const collection = db.collection(name);
                const docs = await collection.find({}).toArray();
                backupData[name] = docs;
            }

            const backupJsonString = JSON.stringify(backupData, null, 2);
            const compressedBuffer = zlib.gzipSync(Buffer.from(backupJsonString, "utf8"));

            const tempFilename = `backup_${Date.now()}.json.gz`;
            const tempFilePath = path.join(BACKUP_TEMP_DIR, tempFilename);

            fs.writeFileSync(tempFilePath, compressedBuffer);

            // Construct file object matching StorageService uploadFile signature
            const fileMock = {
                path: tempFilePath,
                filename: "backup.json.gz", // Fixed filename to overwrite/delete the old one
                mimetype: "application/gzip"
            };

            console.log("[BackupService] Uploading backup to storage...");
            
            // Delete old one explicitly if possible, or upload will overwrite
            // Our key in R2 is database_backup/backup.json.gz
            const backupKey = "database_backup/backup.json.gz";
            try {
                await StorageService.deleteFile(backupKey);
            } catch (err) {
                console.warn("[BackupService] Failed to delete old backup (may not exist yet):", err.message);
            }

            const result = await StorageService.uploadFile(fileMock, "database_backup");
            console.log("[BackupService] Backup upload complete. Result URL:", result.url);

            // Double check cleanup of temp files
            if (fs.existsSync(tempFilePath)) {
                fs.unlinkSync(tempFilePath);
            }

            // Save new fingerprint
            this.saveFingerprint(currentFingerprint);

            return {
                success: true,
                url: result.url,
                skipped: false
            };
        } catch (error) {
            console.error("[BackupService] Backup process failed:", error);
            return { success: false, error: error.message };
        }
    }
}

module.exports = new BackupService();
