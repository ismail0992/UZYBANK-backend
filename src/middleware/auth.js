const crypto = require("crypto");
const User = require("../models/User");
module.exports = async (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const secret = process.env.JWT_SECRET;
    if (!token || !secret)
      return res.status(401).json({ message: "Authentication required" });
    const [body, sig] = token.split(".");
    const expected = crypto
      .createHmac("sha256", secret)
      .update(body || "")
      .digest();
    const actual = Buffer.from(sig || "", "base64url");
    if (
      actual.length !== expected.length ||
      !crypto.timingSafeEqual(actual, expected)
    )
      return res.status(401).json({ message: "Invalid token" });
    const data = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!data.exp || data.exp < Date.now() / 1000)
      return res.status(401).json({ message: "Token expired" });
    req.user = await User.findById(data.sub).select(
      "_id name email accountNumber role",
    );
    if (!req.user) return res.status(401).json({ message: "Invalid token" });
    next();
  } catch (_) {
    res.status(401).json({ message: "Invalid token" });
  }
};

module.exports.requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};
module.exports.signToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32)
    throw Object.assign(
      new Error("JWT_SECRET must be at least 32 characters"),
      { status: 500 },
    );
  const raw = process.env.JWT_EXPIRES_IN || "1d";
  const seconds = raw === "7d" ? 604800 : raw === "30d" ? 2592000 : 86400;
  const body = Buffer.from(
    JSON.stringify({
      sub: String(id),
      exp: Math.floor(Date.now() / 1000) + seconds,
    }),
  ).toString("base64url");
  return (
    body +
    "." +
    crypto.createHmac("sha256", secret).update(body).digest("base64url")
  );
};
