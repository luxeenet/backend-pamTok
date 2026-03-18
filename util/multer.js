const multer = require("multer");
const fs = require("fs");

module.exports = multer.diskStorage({
  filename: (req, file, callback) => {
    const filename = Date.now() + Math.floor(Math.random() * 100) + file.originalname;
    callback(null, filename);
  },

  destination: (req, file, callback) => {
    const storageDir = process.env.LOCAL_STORAGE_PATH || "storage";
    if (!fs.existsSync(storageDir)) {
      fs.mkdirSync(storageDir, { recursive: true });
    }
    callback(null, storageDir);
  },
});
