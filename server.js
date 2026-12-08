require("dotenv").config();
// Load local secrets before connecting to MongoDB or registering routes.
const express = require("express");
const connectDB = require("./src/config/db");
const routes = require("./index");
const app = express();
app.use(express.json({ limit: "32kb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
app.get("/api/health", (_req, res) =>
  res.json({ status: "ok", mode: "simulation" }),
);
app.use("/api", routes);
app.use((_req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.status ? err.message : "Internal server error" });
});
const port = Number(process.env.PORT || 5000);
connectDB()
  .then(() =>
    app.listen(port, () => console.log(`UZYBANK API listening on ${port}`)),
  )
  .catch((e) => {
    console.error("Database connection failed:", e.message);
    process.exit(1);
  });
