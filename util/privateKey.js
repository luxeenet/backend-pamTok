const admin = require("firebase-admin");
const path = require("path");

// Load the local setting.json file
// We use path.join to ensure it finds the file regardless of where this script is run
const settings = require(path.join(__dirname, "../setting"));

const initFirebase = async () => {
  try {
    // 1. If already initialized, just return the admin instance
    if (admin.apps.length > 0) {
      return admin;
    }

    // 2. Validate that the privateKey object exists in your setting.json
    if (!settings || !settings.privateKey) {
      throw new Error("privateKey not found in local setting.json file");
    }

    // 3. Initialize using the object from the JSON file
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: settings.privateKey.project_id,
        clientEmail: settings.privateKey.client_email,
        // Ensure literal \n in the string are converted to real newlines
        privateKey: settings.privateKey.private_key.replace(/\\n/g, '\n'),
      }),
    });

    console.log("✅ Firebase Admin SDK initialized from local setting.json");
    return admin;
  } catch (error) {
    console.error("❌ Firebase Init Error:", error.message);
    return null;
  }
};

// module.exports = initFirebase();
module.exports = initFirebase;
