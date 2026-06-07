require("dotenv").config();
const express = require("express");
const cors = require("cors");
const uploadRoute = require("./routes/routes.upload.js");

const app = express();

/**
 * Temporary -> will remove in future
 */
const fs = require("fs");
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Allow frontend at 5173 to call backend
app.use(
  cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173" }),
);

// Serve processed files
app.use("/processed", express.static("processed"));

app.use("/fileUpload", uploadRoute);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Global error handler:", err);
  res.status(500).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

module.exports = app;
