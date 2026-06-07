const fileQueue = require("../queues/fileQueue");
const { v4: uuidv4 } = require("uuid");

async function uploadAndQueueFile(req, res) {
  try {
    const file = req.file;

    if (!file) {
      return res
        .status(400)
        .json({ success: false, message: "No file uploaded" });
    }

    const jobId = uuidv4();

    const job = await fileQueue.add(
      "process-file",
      {
        jobId: jobId,
        fileName: file.originalname,
        filePath: file.path,
        fileSize: file.size,
        mimeType: file.mimetype,
        uploadedBy: req.user?.id || "anonymous",
        uploadedAt: new Date().toISOString(),
        metadata: {
          originalName: file.originalname,
          encoding: file.encoding,
        },
      },
      {
        attempts: 3,
      },
    );

    return res.status(202).json({
      success: true,
      message: "File received and queued for processing",
      data: {
        jobId: jobId,
        queueJobId: job.id,
        fileName: file.originalname,
        fileSize: file.size,
        status: "queued",
        statusCheckUrl: `/fileUpload/status/${jobId}`,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error queuing file:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to queue file for processing",
      error: error.message,
    });
  }
}

async function getJobStatus(req, res) {
  try {
    const { jobId } = req.params;
    const jobState = await fileQueue.getJob(jobId);

    if (!jobState) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }

    const state = await jobState.getState();

    return res.status(200).json({
      success: true,
      data: {
        jobId: jobId,
        state: state,
        result: jobState.returnvalue || null,
        failedReason: jobState.failedReason || null,
        attempts: jobState.attemptsMade || 0,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to get job status",
      error: error.message,
    });
  }
}

module.exports = {
  uploadAndQueueFile,
  getJobStatus,
};

/*
Notes:
- What was wrong: multiple issues originally: wrong import path, mismatched variable names (filequeue vs fileQueue), and `getJobStatus` was incorrectly declared inside `uploadAndQueueFile` making it unreachable.
- Fixes made: corrected controller exports, fixed queue call, and standardized the status URL to `/fileUpload/status/:jobId`.
- Topics to learn: Express routing, middleware order, CommonJS modules (`require`/`module.exports`), async/await, and basic job queue concepts.

Project flow (short):
- Client uploads file -> `multer` middleware saves to `uploads/`.
- Controller generates `jobId` and calls `fileQueue.add`.
- In-memory queue schedules `fileWorker.processJob`.
- Worker validates/transforms/deduplicates and saves results to `data/jobs.json`.
- Client polls `/fileUpload/status/:jobId` to get job state/result.
*/
