const fs = require("fs").promises;
const path = require("path");

const jobsFile = path.join(process.cwd(), "data", "jobs.json");

async function ensureDataFile() {
  const dir = path.dirname(jobsFile);
  await fs.mkdir(dir, { recursive: true });
  try {
    await fs.access(jobsFile);
  } catch (e) {
    await fs.writeFile(jobsFile, JSON.stringify({}), "utf8");
  }
}

async function readJobs() {
  await ensureDataFile();
  const content = await fs.readFile(jobsFile, "utf8");
  try {
    return JSON.parse(content || "{}");
  } catch (e) {
    return {};
  }
}

async function writeJobs(jobs) {
  await ensureDataFile();
  await fs.writeFile(jobsFile, JSON.stringify(jobs, null, 2), "utf8");
}

async function saveJobResult(jobId, result) {
  const jobs = await readJobs();
  jobs[jobId] = { state: result.state || "completed", result };
  await writeJobs(jobs);
  return jobs[jobId];
}

async function getJob(jobId) {
  const jobs = await readJobs();
  return jobs[jobId] || null;
}

module.exports = { saveJobResult, getJob };

/*
Notes:
- Purpose: simple JSON-backed storage for job results to avoid requiring an external database during local development.
- Usage: `saveJobResult(jobId, result)` stores the result under `data/jobs.json`; `getJob(jobId)` retrieves it.
- Topics to learn: lightweight persistence options (file-based vs real DB), race conditions when writing files concurrently.
*/
