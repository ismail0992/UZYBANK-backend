require("dotenv").config();
const mongoose = require("mongoose");
const readline = require("readline");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const User = require("../src/models/User");
const Account = require("../src/models/Account");

function ask(prompt) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(prompt, (answer) => { rl.close(); resolve(answer.trim()); }));
}
function askPassword(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== "function") return reject(new Error("Run npm run create-admin in an interactive terminal so the password can be entered privately."));
    process.stdout.write(prompt);
    let value = "";
    const cleanup = () => { input.removeListener("data", onData); input.setRawMode(false); input.pause(); process.stdout.write("\n"); };
    const onData = (chunk) => {
      const key = chunk.toString("utf8");
      if (key === "\u0003") { cleanup(); reject(new Error("Cancelled")); return; }
      if (key === "\r" || key === "\n") { cleanup(); resolve(value); return; }
      if (key === "\u007f" || key === "\b") { value = value.slice(0, -1); return; }
      if (!key.startsWith("\u001b")) value += key;
    };
    input.setRawMode(true); input.resume(); input.on("data", onData);
  });
}

async function main() {
  const uri = process.env.MONGO_URI || process.env.MONGOURL || process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGO_URI in .env first.");
  await mongoose.connect(uri);
  if (await User.exists({ role: "admin" })) throw new Error("An admin already exists. Sign in as an admin to grant additional admin roles.");
  const name = await ask("Admin name: ");
  const email = (await ask("Admin email: ")).toLowerCase();
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a name and valid email.");
  let user = await User.findOne({ email });
  if (user) {
    user.role = "admin";
    await user.save();
    console.log(`Existing account ${user.email} was promoted. Sign in with its current password.`);
  } else {
    const password = await askPassword("Admin password (minimum 12 characters; input hidden): ");
    if (password.length < 12) throw new Error("Admin password must be at least 12 characters.");
    user = await User.create({ name, email, role: "admin", passwordHash: await bcrypt.hash(password, 12), accountNumber: `23${crypto.randomBytes(5).toString("hex").toUpperCase()}` });
    await Account.create({ user: user.id });
    console.log(`Admin account created for ${user.email}.`);
  }
  console.log("Use POST /api/auth/login to sign in.");
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect(); });
