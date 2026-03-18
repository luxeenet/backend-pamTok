
// const Version = require("../../models/version.model");

// exports.checkVersion = async (req, res) => {
//   try {
//     const { version, platform } = req.body;

//     if (!version || !platform) {
//       return res.status(400).json({
//         status: false,
//         message: "Version and platform are required.",
//       });
//     }

//     const appVersion = await Version.findOne({ platform });

//     if (!appVersion) {
//       return res.status(404).json({
//         status: false,
//         message: "Version information not found for this platform.",
//       });
//     }

//     const userVersion = version.split(".").map(Number);
//     const latestVersion = appVersion.latestVersion.split(".").map(Number);
//     const minSupportedVersion = appVersion.minSupportedVersion
//       .split(".")
//       .map(Number);

//     let isUpdateAvailable = false;
//     for (let i = 0; i < latestVersion.length; i++) {
//       if (userVersion[i] < latestVersion[i]) {
//         isUpdateAvailable = true;
//         break;
//       }
//       if (userVersion[i] > latestVersion[i]) {
//         break;
//       }
//     }

//     let isForceUpdate = false;
//     for (let i = 0; i < minSupportedVersion.length; i++) {
//       if (userVersion[i] < minSupportedVersion[i]) {
//         isForceUpdate = true;
//         break;
//       }
//       if (userVersion[i] > minSupportedVersion[i]) {
//         break;
//       }
//     }

//     if (isForceUpdate) {
//       return res.status(200).json({
//         status: true,
//         isUpdateAvailable: true,
//         isForceUpdate: true,
//         updateMessage:
//           "This version of the app is outdated and no longer maintained. Please update to the latest version.",
//       });
//     }

//     if (isUpdateAvailable) {
//       return res.status(200).json({
//         status: true,
//         isUpdateAvailable: true,
//         isForceUpdate: false,
//         updateMessage: "A new version of the app is available.",
//       });
//     }

//     return res.status(200).json({
//       status: true,
//       isUpdateAvailable: false,
//       isForceUpdate: false,
//       message: "You are using the latest version of the app.",
//     });
//   } catch (error) {
//     console.log(error);
//     return res
//       .status(500)
//       .json({ status: false, message: "Internal server error." });
//   }
// };
// const Version = require("../../models/version.model");

// exports.checkVersion = async (req, res) => {
//   try {
//     const { version, platform } = req.body;

//     if (!version || !platform) {
//       return res.status(400).json({
//         status: false,
//         message: "Version and platform are required.",
//       });
//     }

//     const appVersion = await Version.findOne({ platform });

//     if (!appVersion) {
//       return res.status(404).json({
//         status: false,
//         message: "Version information not found for this platform.",
//       });
//     }

//     const userVersion = version.split(".").map(Number);
//     const latestVersion = appVersion.latestVersion.split(".").map(Number);
//     const minSupportedVersion = appVersion.minSupportedVersion
//       .split(".")
//       .map(Number);

//     let isUpdateAvailable = false;
//     for (let i = 0; i < latestVersion.length; i++) {
//       if (userVersion[i] < latestVersion[i]) {
//         isUpdateAvailable = true;
//         break;
//       }
//       if (userVersion[i] > latestVersion[i]) {
//         break;
//       }
//     }

//     let isForceUpdate = false;
//     for (let i = 0; i < minSupportedVersion.length; i++) {
//       if (userVersion[i] < minSupportedVersion[i]) {
//         isForceUpdate = true;
//         break;
//       }
//       if (userVersion[i] > minSupportedVersion[i]) {
//         break;
//       }
//     }

//     let appLink;

//     switch (platform) {
//       case "android":
//         appLink = appVersion.androidAppLink;
//         break;
//       case "ios":
//         appLink = appVersion.iosAppLink;
//         break;
//       case "web":
//         appLink = appVersion.webAppLink;
//         break;
//       default:
//         appLink = null;
//     }

//     if (isForceUpdate) {
//       return res.status(200).json({
//         status: true,
//         isUpdateAvailable: true,
//         isForceUpdate: true,
//         updateMessage:
//           "This version of the app is outdated and no longer maintained. Please update to the latest version.",
//         appLink,
//       });
//     }

//     if (isUpdateAvailable) {
//       return res.status(200).json({
//         status: true,
//         isUpdateAvailable: true,
//         isForceUpdate: false,
//         updateMessage: "A new version of the app is available.",
//         appLink,
//       });
//     }

//     return res.status(200).json({
//       status: true,
//       isUpdateAvailable: false,
//       isForceUpdate: false,
//       message: "You are using the latest version of the app.",
//     });
//   } catch (error) {
//     console.log(error);
//     return res
//       .status(500)
//       .json({ status: false, message: "Internal server error." });
//   }
// };
const Version = require("../../models/version.model");

exports.checkVersion = async (req, res) => {
  try {
    const { version, platform } = req.body;

    if (!version || !platform) {
      return res.status(400).json({
        status: false,
        message: "Version and platform are required.",
      });
    }

    // Find version data for the specific platform (android/ios)
    const appVersion = await Version.findOne({ platform });

    if (!appVersion) {
      return res.status(404).json({
        status: false,
        message: "Version information not found for this platform.",
      });
    }

    // Helper to compare versions (returns true if current < latest)
    const isVersionLower = (current, target) => {
      const v1 = current.split(".").map(Number);
      const v2 = target.split(".").map(Number);
      for (let i = 0; i < Math.max(v1.length, v2.length); i++) {
        const num1 = v1[i] || 0;
        const num2 = v2[i] || 0;
        if (num1 < num2) return true;
        if (num1 > num2) return false;
      }
      return false;
    };

    const isUpdateAvailable = isVersionLower(version, appVersion.latestVersion);
    const isForceUpdate = isVersionLower(version, appVersion.minSupportedVersion);

    let appLink;
    switch (platform) {
      case "android": appLink = appVersion.androidAppLink; break;
      case "ios": appLink = appVersion.iosAppLink; break;
      case "web": appLink = appVersion.webAppLink; break;
      default: appLink = null;
    }

    // Use the custom message from the database, or fall back to a default if empty
    const dbMessage = appVersion.updateMessage && appVersion.updateMessage.trim() !== "" 
                      ? appVersion.updateMessage 
                      : "A new version of the app is available. Please update for the best experience.";

    if (isForceUpdate) {
      return res.status(200).json({
        status: true,
        isUpdateAvailable: true,
        isForceUpdate: true,
        updateMessage: dbMessage, // Dynamic from DB
        appLink,
      });
    }

    if (isUpdateAvailable) {
      return res.status(200).json({
        status: true,
        isUpdateAvailable: true,
        isForceUpdate: false,
        updateMessage: dbMessage, // Dynamic from DB
        appLink,
      });
    }

    return res.status(200).json({
      status: true,
      isUpdateAvailable: false,
      isForceUpdate: false,
      updateMessage: "You are using the latest version.",
      message: "Success",
    });
  } catch (error) {
    console.error("Version Check Error:", error);
    return res.status(500).json({ status: false, message: "Internal server error." });
  }
};