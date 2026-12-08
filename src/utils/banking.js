const mongoose = require("mongoose");
const crypto = require("crypto");
const Transaction = require("../models/Transaction");
const CURRENCY = () => process.env.CURRENCY || "NGN";
const SAVINGS_RATE = 5;
const FIXED_RATE = 10;
function amountToMinor(x) {
  if (
    (typeof x !== "number" && typeof x !== "string") ||
    !/^\d+(\.\d{1,2})?$/.test(String(x)) ||
    !Number.isFinite(Number(x)) ||
    Number(x) <= 0
  )
    throw Object.assign(
      new Error("Amount must be positive with at most 2 decimal places"),
      { status: 422 },
    );
  return Math.round(Number(x) * 100);
}
function displayAmount(x) {
  return (x / 100).toFixed(2);
}
function reference() {
  return "UZ" + crypto.randomBytes(8).toString("hex").toUpperCase();
}
async function financialOperation(fn) {
  const s = await mongoose.startSession();
  try {
    let r;
    await s.withTransaction(async () => {
      r = await fn(s);
    });
    return r;
  } finally {
    await s.endSession();
  }
}
async function addTransaction(
  s,
  account,
  type,
  amountMinor,
  details = {},
  status = "completed",
) {
  const [t] = await Transaction.create(
    [{ account, type, amountMinor, reference: reference(), details, status }],
    { session: s },
  );
  return t;
}
module.exports = {
  CURRENCY,
  SAVINGS_RATE,
  FIXED_RATE,
  amountToMinor,
  displayAmount,
  reference,
  financialOperation,
  addTransaction,
};
