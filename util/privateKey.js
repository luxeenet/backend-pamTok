const admin = require("firebase-admin");
const path = require("path");

// Fallback local setting.js if MongoDB global.settingJSON is not loaded yet
const localSettings = require(path.join(__dirname, "../setting"));

const initFirebase = async () => {
  try {
    // Prefer DB-backed global.settingJSON.privateKey (pamtok-2f72e) over local template setting.js
    const pk =
      (global.settingJSON && global.settingJSON.privateKey && global.settingJSON.privateKey.project_id
        ? global.settingJSON.privateKey
        : null) || (localSettings && localSettings.privateKey);

    if (!pk || !pk.project_id || !pk.client_email || !pk.private_key) {
      throw new Error("privateKey not found in global.settingJSON or local setting.js");
    }

    // If already initialized with the matching projectId, return existing instance
    if (admin.apps.length > 0) {
      const existingProjectId = admin.app().options?.credential?.projectId;
      if (!existingProjectId || existingProjectId === pk.project_id) {
        return admin;
      }
      await admin.app().delete();
    }

    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: pk.project_id,
        clientEmail: pk.client_email,
        privateKey: pk.private_key.replace(/\\n/g, "\n"),
      }),
    });

    console.log(`✅ Firebase Admin SDK initialized for project: ${pk.project_id}`);
    return admin;
  } catch (error) {
    console.error("❌ Firebase Init Error:", error.message);
    return null;
  }
};

module.exports = initFirebase;
