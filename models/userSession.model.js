const mongoose = require("mongoose");

const userSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, default: null },
    duration: { type: Number, default: 0 }, // in seconds
    dateString: { type: String, required: true }, // YYYY-MM-DD
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSessionSchema.index({ userId: 1 });
userSessionSchema.index({ dateString: 1 });
userSessionSchema.index({ startTime: -1 });

module.exports = mongoose.model("UserSession", userSessionSchema);
