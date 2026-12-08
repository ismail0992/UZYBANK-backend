const crypto = require("crypto");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const Account = require("../models/Account");
const { signToken } = require("../middleware/auth");
const legacyHash = (p, s) =>
  crypto.pbkdf2Sync(p, s, 310000, 32, "sha256").toString("hex");
const pub = (u, a) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  accountNumber: u.accountNumber,
  role: u.role || "user",
  balance: (a.balanceMinor / 100).toFixed(2),
  currency: a.currency,
});
exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      typeof email !== "string" ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 6
    )
      return res
        .status(422)
        .json({
          message:
            "Name, valid email, and password of at least 6 characters are required",
        });
    const normalized = email.trim().toLowerCase();
    if (await User.exists({ email: normalized }))
      return res.status(409).json({ message: "Email is already registered" });
    const u = await User.create({
      name: name.trim(),
      email: normalized,
      passwordHash: await bcrypt.hash(password, 12),
      accountNumber: "23" + crypto.randomBytes(5).toString("hex").toUpperCase(),
      role: "user",
    });
    const a = await Account.create({ user: u.id });
    res.status(201).json({ token: signToken(u.id), user: pub(u, a) });
  } catch (e) {
    next(e);
  }
};
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const u = await User.findOne({
      email: String(email || "")
        .trim()
        .toLowerCase(),
    }).select("+passwordHash +passwordSalt");
    if (!u || typeof password !== "string")
      return res
        .status(401)
        .json({ message: "Email or password is incorrect" });
    let validPassword = false;
    if (/^\$2[aby]\$/.test(u.passwordHash)) {
      validPassword = await bcrypt.compare(password, u.passwordHash);
    } else if (u.passwordSalt) {
      const candidate = Buffer.from(legacyHash(password, u.passwordSalt), "hex");
      const stored = Buffer.from(u.passwordHash, "hex");
      validPassword = candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
      if (validPassword) {
        u.passwordHash = await bcrypt.hash(password, 12);
        u.passwordSalt = undefined;
        await u.save();
      }
    }
    if (!validPassword)
      return res
        .status(401)
        .json({ message: "Email or password is incorrect" });
    const account = await Account.findOne({ user: u.id });
    res.json({ token: signToken(u.id), user: pub(u, account) });
  } catch (e) {
    next(e);
  }
};
