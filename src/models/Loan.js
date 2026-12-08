const mongoose = require("mongoose");
module.exports = mongoose.model(
  "Loan",
  new mongoose.Schema(
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
      amountMinor: { type: Number, required: true },
      termMonths: { type: Number, required: true },
      purpose: { type: String, required: true, maxlength: 300 },
      status: {
        type: String,
        enum: ["pending_review", "approved", "declined"],
        default: "pending_review",
      },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      reviewedAt: { type: Date },
    },
    { timestamps: true },
  ),
);
