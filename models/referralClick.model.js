const mongoose = require("mongoose");

const referralClickSchema = new mongoose.Schema(
  {
    ipAddress: { type: String, required: true },
    userAgent: { type: String, default: "" },
    inviterId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: Date, default: Date.now, expires: 3600 } // TTL index: auto delete after 1 hour
  },
  {
    versionKey: false
  }
);

referralClickSchema.index({ ipAddress: 1, userAgent: 1 });

module.exports = mongoose.model("ReferralClick", referralClickSchema);
