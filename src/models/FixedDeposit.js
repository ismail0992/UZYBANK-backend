const mongoose = require("mongoose");
module.exports = mongoose.model(
  "FixedDeposit",
  new mongoose.Schema(
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
      account: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        required: true,
      },
      principalMinor: { type: Number, required: true },
      annualRatePercent: { type: Number, required: true },
      termDays: { type: Number, required: true },
      maturityAt: { type: Date, required: true },
      status: { type: String, enum: ["active", "matured"], default: "active" },
      claimedAt: Date,
    },
    { timestamps: true },
  ),
);
