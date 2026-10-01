const crypto = require("crypto");

//get setting
exports.getSetting = async (req, res) => {
  try {
    const setting = global.settingJSON ? global.settingJSON : null;
    if (!setting) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    return res.status(200).json({ status: true, message: "Success", data: setting });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

// get Dynamic ICE Servers (TURN credentials)
exports.getIceServers = async (req, res) => {
  try {
    const setting = global.settingJSON;

    const secret = setting ? setting.turnSecretKey : "YOUR_CHOSEN_SECRET_KEY";
    const vpsIp = setting ? setting.turnServerIp : "YOUR_VPS_IP";

    const unixTimestamp = parseInt(Date.now() / 1000) + 24 * 3600; // 24 hours validity
    const username = `${unixTimestamp}:pamtok_user`;

    const password = crypto
      .createHmac("sha1", secret)
      .update(username)
      .digest("base64");

    return res.status(200).json({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        {
          urls: `turn:${vpsIp}:3478`,
          username: username,
          credential: password,
        },
        {
          urls: `turn:${vpsIp}:3478?transport=tcp`,
          username: username,
          credential: password,
        },
      ],
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: false, error: error.message || "Internal Server Error" });
  }
};

