const fs = require("fs");

/**
 * Bunny Stream API client (free adaptive HLS transcoding, zero VPS CPU load).
 * Required env vars:
 *   BUNNY_STREAM_LIBRARY_ID
 *   BUNNY_STREAM_API_KEY
 *   BUNNY_STREAM_CDN_HOST (e.g. vz-xxxxxxxx-xxx.b-cdn.net)
 */
class BunnyStreamService {
  static isConfigured() {
    return Boolean(
      process.env.BUNNY_STREAM_LIBRARY_ID &&
        process.env.BUNNY_STREAM_API_KEY &&
        process.env.BUNNY_STREAM_CDN_HOST
    );
  }

  static async uploadVideo(filePath, title = "PamTok Reel") {
    const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID;
    const apiKey = process.env.BUNNY_STREAM_API_KEY;
    const cdnHost = process.env.BUNNY_STREAM_CDN_HOST.replace(/^https?:\/\//i, "").replace(/\/+$/, "");

    // 1. Create video entry in Bunny Stream library
    const createRes = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos`,
      {
        method: "POST",
        headers: {
          AccessKey: apiKey,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: String(title).slice(0, 120) || "PamTok Reel" }),
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text();
      throw new Error(`Bunny Stream create failed (${createRes.status}): ${errText}`);
    }

    const created = await createRes.json();
    const guid = created.guid;
    if (!guid) {
      throw new Error("Bunny Stream did not return a video guid.");
    }

    // 2. Upload raw video stream (Bunny handles adaptive HLS transcoding)
    const fileBuffer = fs.readFileSync(filePath);
    const uploadRes = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos/${guid}`,
      {
        method: "PUT",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/octet-stream",
        },
        body: fileBuffer,
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Bunny Stream upload failed (${uploadRes.status}): ${errText}`);
    }

    return {
      guid,
      hlsUrl: `https://${cdnHost}/${guid}/playlist.m3u8`,
      thumbnailUrl: `https://${cdnHost}/${guid}/thumbnail.jpg`,
    };
  }
}

module.exports = BunnyStreamService;
