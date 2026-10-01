const InterestCategory = require("../../models/interestCategory.model");

exports.getInterestCategories = async (req, res) => {
  try {
    const interestCategories = await InterestCategory.find({ isActive: true }).sort({ name: 1 });
    return res.status(200).json({
      status: true,
      message: "Active categories retrieved successfully.",
      interestCategories,
    });
  } catch (error) {
    console.error("Error fetching interest categories:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};
