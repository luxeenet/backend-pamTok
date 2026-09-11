/**
 * fix_hls_https.js
 * ─────────────────────────────────────────────────────────────────────────────
 * One-time migration: rewrite every .m3u8 file in storage/ that still has an
 * "http://" HLS encryption key URI and upgrade it to "https://".
 *
 * Run from the backend root:
 *   node tmp/fix_hls_https.js
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fs   = require("fs");
const path = require("path");

const STORAGE_DIR = path.resolve(__dirname, "../storage");

let scanned = 0;
let patched  = 0;
let skipped  = 0;
let errors   = 0;

function walkDir(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    console.error(`  [ERROR] Cannot read dir: ${dir} — ${e.message}`);
    errors++;
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      walkDir(fullPath);
    } else if (entry.isFile() && entry.name.endsWith(".m3u8")) {
      scanned++;
      try {
        const original = fs.readFileSync(fullPath, "utf8");

        // Check if any line starts with http:// (the key URI line in HLS)
        if (!original.includes("http://realapi.pamtok.com")) {
          skipped++;
          continue;
        }

        const updated = original.split("\n").map(line => {
          // Only rewrite the key URI line (starts with http://)
          if (line.startsWith("http://realapi.pamtok.com")) {
            return line.replace(/^http:\/\//i, "https://");
          }
          return line;
        }).join("\n");

        if (updated !== original) {
          fs.writeFileSync(fullPath, updated, "utf8");
          console.log(`  [PATCHED] ${fullPath}`);
          patched++;
        } else {
          skipped++;
        }
      } catch (e) {
        console.error(`  [ERROR] Failed to patch ${fullPath}: ${e.message}`);
        errors++;
      }
    }
  }
}

console.log(`\n Scanning: ${STORAGE_DIR}\n`);
walkDir(STORAGE_DIR);

console.log(`
─────────────────────────────────────────
  Scanned : ${scanned} .m3u8 files
  Patched : ${patched}
  Skipped : ${skipped} (already https or no key URI)
  Errors  : ${errors}
─────────────────────────────────────────
`);
