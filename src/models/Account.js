const mongoose = require("mongoose");
module.exports = mongoose.model(
  "Account",
  new mongoose.Schema(
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true,
      },
      balanceMinor: { type: Number, default: 0, min: 0, required: true },
      currency: {
        type: String,
        default: () => process.env.CURRENCY || "NGN",
        required: true,
      },
    },
    { timestamps: true },
  ),
);
