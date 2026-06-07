// Lightweight in-memory queue fallback for local development
const { v4: uuidv4 } = require("uuid");
const fileWorker = require("../workers/fileWorker");

const jobs = new Map();

async function add(name, data, opts) {
  const id = data.jobId || uuidv4();
  const job = {
    id,
    name,
    data,
    opts,
    state: "queued",
    attemptsMade: 0,
    failedReason: null,
    returnvalue: null,
  };

  jobs.set(id, job);

  // Process asynchronously
  setImmediate(async () => {
    job.state = "active";
    try {
      const result = await fileWorker.processJob(job);
      job.state = "completed";
      job.returnvalue = result;
      job.completedAt = new Date().toISOString();
    } catch (err) {
      job.state = "failed";
      job.failedReason = err.message;
      job.attemptsMade = (job.attemptsMade || 0) + 1;
    }
  });

  return job;
}

async function getJob(id) {
  const job = jobs.get(id);
  if (!job) return null;

  return {
    id: job.id,
    getState: async () => job.state,
    attemptsMade: job.attemptsMade,
    failedReason: job.failedReason,
    returnvalue: job.returnvalue,
  };
}

module.exports = { add, getJob };

/*
Notes:
- What was wrong: Original code used `bullmq` with Redis which requires a running Redis server and caused missing-local-environment issues for quick development.
- Fixes: Replaced with a simple in-memory queue implementation that exposes `add` and `getJob` APIs compatible with the controller.
- Topics to learn: job queues, Redis vs in-memory implementations, and designing small fallbacks for local development.
*/
