const mongoose = require("mongoose");
module.exports = mongoose.model(
  "Transaction",
  new mongoose.Schema(
    {
      account: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        required: true,
        index: true,
      },
      type: {
        type: String,
        enum: [
          "deposit",
          "withdrawal",
          "transfer_in",
          "transfer_out",
          "transfer_refund",
          "bill_payment",
          "fixed_deposit_open",
          "fixed_deposit_maturity",
          "loan_disbursement",
        ],
        required: true,
      },
      amountMinor: { type: Number, required: true },
      reference: { type: String, required: true, unique: true },
      status: {
        type: String,
        enum: ["completed", "pending", "cancelled"],
        default: "completed",
      },
      details: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    { timestamps: true },
  ),
);
