
// const mongoose = require("mongoose");

// const versionSchema = new mongoose.Schema(
//   {
//     latestVersion: {
//       type: String,
//       trim: true,
//       default: null,
//     },
//     releaseDate: {
//       type: String,
//       trim: true,
//       default: null,
//     },
//     minSupportedVersion: {
//       type: String,
//       trim: true,
//       default: null,
//     },
//     platform: {
//       type: String,
//       trim: true,
//       default: null,
//     },
//     updateMessage: {
//       type: String,
//       trim: true,
//       default: null,
//     },
//     isForceUpdate: {
//       type: Boolean,
//       default: false,
//     },

//     appLink: {
//       type: String,
//       trim: true,
//       default: null,
//     },
//   },
//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// module.exports = mongoose.model("Version", versionSchema);
const mongoose = require("mongoose");

const versionSchema = new mongoose.Schema(
  {
    latestVersion: {
      type: String,
      trim: true,
      default: null,
    },
    releaseDate: {
      type: String,
      trim: true,
      default: null,
    },
    minSupportedVersion: {
      type: String,
      trim: true,
      default: null,
    },
    platform: {
      type: String,
      trim: true,
      default: null,
    },
    updateMessage: {
      type: String,
      trim: true,
      default: null,
    },
    isForceUpdate: {
      type: Boolean,
      default: false,
    },
    androidAppLink: {
      type: String,
      trim: true,
      default: null,
    },
    iosAppLink: {
      type: String,
      trim: true,
      default: null,
    },
    webAppLink: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("Version", versionSchema);
