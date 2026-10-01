const mongoose = require("mongoose");

const sleepCreatorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // User who performed the sleep action
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // Creator who is slept
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

sleepCreatorSchema.index({ userId: 1 });
sleepCreatorSchema.index({ creatorId: 1 });
sleepCreatorSchema.index({ userId: 1, creatorId: 1 }, { unique: true });

module.exports = mongoose.model("SleepCreator", sleepCreatorSchema);
