const User = require("../models/user.model");

module.exports = async (req, res, next) => {
  try {
    const userId = req.body.userId || req.query.userId;
    if (!userId) {
      return res.status(401).json({
        status: false,
        message: "Unauthorized",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({
        status: false,
        message: "Unauthorized",
      });
    }

    if (user.loginType !== 3) {
      return res.status(403).json({
        status: false,
        message: "Forbidden",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};
