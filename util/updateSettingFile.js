const fs = require("fs");
const path = require("path");

/**
 * Updates the setting.js file and the global setting object.
 * @param {Object} settingData - The new settings object from the database.
 */
const updateSettingFile = (settingData) => {
    try {
        const settingJSON = JSON.stringify(settingData, null, 2);
        const filePath = path.join(__dirname, "../setting.js");

        fs.writeFileSync(filePath, `module.exports = ${settingJSON};`, "utf8");

        global.settingJSON = settingData; // Still update global variable for runtime access
        console.log("Settings file and global variable updated via utility.");
    } catch (error) {
        console.error("Error updating settings file:", error);
    }
};

module.exports = updateSettingFile;
