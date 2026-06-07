const fs = require("fs").promises;
const path = require("path");
const extractCSV = require("../extract/upload.extract.js");
const userSchema = require("../validate/upload.validate.js");
const transformUser = require("../transform/uploads.transform.js");
const deduplicate = require("../transform/uploads.deuplicatoin.js");
const storage = require("../db/storage");

async function processJob(job) {
  console.log(`Processing job ${job.id}`);
  const { data } = job;
  const { fileName, filePath, mimeType } = data;

  try {
    let rows = [];

    // Determine file type by mime or extension
    const ext = path.extname(fileName).toLowerCase();

    if (mimeType === "application/json" || ext === ".json") {
      const content = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(content);
      rows = Array.isArray(parsed) ? parsed : [parsed];
    } else if (mimeType === "text/csv" || ext === ".csv") {
      rows = await extractCSV(filePath);
    } else {
      // Unsupported types - treat as empty
      rows = [];
    }

    // Validation
    const validRows = [];
    const errorRows = [];
    for (const row of rows) {
      const { value, error } = userSchema.validate(row, {
        abortEarly: false,
        convert: true,
      });
      if (error) {
        errorRows.push({ row, messages: error.details.map((d) => d.message) });
      } else {
        validRows.push(value);
      }
    }

    // Transform
    const transformed = validRows.map(transformUser);

    // Deduplicate
    const deduped = deduplicate(transformed);

    const result = {
      jobId: job.id,
      fileName,
      totalRows: rows.length,
      validRows: validRows.length,
      errorRows: errorRows.length,
      errors: errorRows,
      processedAt: new Date().toISOString(),
      processedData: deduped,
    };

    // Save result to storage
    await storage.saveJobResult(job.id, result);

    // Move file to processed folder
    const processedDir = path.join(process.cwd(), "processed");
    await fs.mkdir(processedDir, { recursive: true });
    const processedPath = path.join(processedDir, fileName);
    await fs.rename(filePath, processedPath).catch(() => {});

    return result;
  } catch (err) {
    await storage.saveJobResult(job.id, {
      jobId: job.id,
      error: err.message,
      state: "failed",
    });
    console.error(`Error processing job ${job.id}:`, err);
    throw err;
  }
}

module.exports = { processJob };

/*
Notes:
- What was wrong: previously this file attempted to create a `bullmq` Worker which requires Redis and used undefined variables (e.g., `db`) and passed incorrect data (CSV extractor was called with file contents instead of file path).
- Fixes: simplified to a `processJob(job)` function that reads the uploaded file, extracts CSV/JSON rows, validates using Joi, transforms, deduplicates, saves results to a local JSON store, and moves the uploaded file to `processed/`.
- Topics to learn: file I/O in Node (`fs.promises`), stream-based CSV parsing, data validation with Joi, basic ETL steps (extract -> validate -> transform -> dedupe -> load), and error handling in async functions.
*/
