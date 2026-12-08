const mongoose = require("mongoose");
module.exports = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 100,
      },
      email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
      },
      role: { type: String, enum: ["user", "admin"], default: "user", index: true },
      passwordHash: { type: String, required: true, select: false },
      passwordSalt: { type: String, select: false },
      accountNumber: { type: String, required: true, unique: true },
    },
    { timestamps: true },
  ),
);
