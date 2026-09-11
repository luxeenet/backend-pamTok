/**
 * fix_r2_hls_https.js
 * ─────────────────────────────────────────────────────────────────────────────
 * One-time migration: scan all .m3u8 files in Cloudflare R2 and rewrite any
 * "http://" HLS encryption key URIs to "https://".
 *
 * Run from the backend root:
 *   node tmp/fix_r2_hls_https.js
 * ─────────────────────────────────────────────────────────────────────────────
 */

require("dotenv").config();

const {
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
  PutObjectCommand,
} = require("@aws-sdk/client-s3");
const { NodeHttpHandler } = require("@smithy/node-http-handler");
const https = require("https");
const http  = require("http");

// ── Config from .env ─────────────────────────────────────────────────────────
const R2_ENDPOINT   = process.env.R2_ENDPOINT;
const R2_ACCESS_KEY = process.env.R2_ACCESS_KEY;
const R2_SECRET_KEY = process.env.R2_SECRET_KEY;
const R2_BUCKET     = process.env.R2_BUCKET_NAME;

if (!R2_ENDPOINT || !R2_ACCESS_KEY || !R2_SECRET_KEY || !R2_BUCKET) {
  console.error("❌  Missing R2 env vars. Check .env for R2_ENDPOINT, R2_ACCESS_KEY, R2_SECRET_KEY, R2_BUCKET_NAME");
  process.exit(1);
}

const s3 = new S3Client({
  region: "auto",
  endpoint: R2_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: R2_ACCESS_KEY,
    secretAccessKey: R2_SECRET_KEY,
  },
  requestHandler: new NodeHttpHandler({
    connectionTimeout: 30000,
    socketTimeout: 30000,
    httpsAgent: new https.Agent({ family: 4 }),
    httpAgent:  new http.Agent({ family: 4 }),
  }),
});

// ── Helper: stream → string ──────────────────────────────────────────────────
async function streamToString(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    stream.on("end",  () => resolve(Buffer.concat(chunks).toString("utf8")));
    stream.on("error", reject);
  });
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function run() {
  let scanned = 0, patched = 0, skipped = 0, errors = 0;
  let continuationToken;

  console.log(`\n🔍  Scanning R2 bucket: ${R2_BUCKET} for .m3u8 files...\n`);

  do {
    const listCmd = new ListObjectsV2Command({
      Bucket: R2_BUCKET,
      ContinuationToken: continuationToken,
    });

    const listResp = await s3.send(listCmd);
    const m3u8Keys = (listResp.Contents || [])
      .map((o) => o.Key)
      .filter((k) => k.endsWith(".m3u8"));

    for (const key of m3u8Keys) {
      scanned++;
      try {
        // Download
        const getResp = await s3.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
        const original = await streamToString(getResp.Body);

        if (!original.includes("http://realapi.pamtok.com")) {
          skipped++;
          continue;
        }

        // Patch: rewrite http:// → https:// only on the key URI line
        const patched_content = original
          .split("\n")
          .map((line) =>
            line.startsWith("http://realapi.pamtok.com")
              ? line.replace(/^http:\/\//i, "https://")
              : line
          )
          .join("\n");

        if (patched_content === original) {
          skipped++;
          continue;
        }

        // Re-upload with same key and correct content-type
        await s3.send(new PutObjectCommand({
          Bucket:       R2_BUCKET,
          Key:          key,
          Body:         Buffer.from(patched_content, "utf8"),
          ContentType:  "application/x-mpegURL",
          CacheControl: "public, max-age=31536000",
        }));

        console.log(`  ✅ PATCHED  ${key}`);
        patched++;
      } catch (e) {
        console.error(`  ❌ ERROR    ${key}: ${e.message}`);
        errors++;
      }
    }

    continuationToken = listResp.IsTruncated ? listResp.NextContinuationToken : undefined;
  } while (continuationToken);

  console.log(`
─────────────────────────────────────────
  Scanned  : ${scanned} .m3u8 files in R2
  Patched  : ${patched}
  Skipped  : ${skipped} (already https or no key URI)
  Errors   : ${errors}
─────────────────────────────────────────
`);
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
