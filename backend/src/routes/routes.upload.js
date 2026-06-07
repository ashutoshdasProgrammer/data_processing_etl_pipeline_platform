const express = require("express");
const {
  uploadAndQueueFile,
  getJobStatus,
} = require("../controller/upload.controller");
const upload = require("../middlewares/upload.middlewares.js");
const router = express.Router();

// Routes
router.post("/upload", upload.single("file"), uploadAndQueueFile);
router.get("/status/:jobId", getJobStatus);

module.exports = router;

/*
Notes:
- What was wrong: previously referenced a non-existent controller path (`../controllers/fileController`).
- Fixes: updated to require the correct controller `../controller/upload.controller` and removed unused imports.
- Topics to learn: Express `Router`, route organization, and keeping import paths aligned with folder structure.
*/
