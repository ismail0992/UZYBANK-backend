const mongoose = require("mongoose");
module.exports = async function connectDB() {
  const uri = process.env.MONGO_URI || process.env.MONGOURL || process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGO_URI, MONGOURL, or MONGODB_URI in .env");
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
  console.log("MongoDB connected");
};
