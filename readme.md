USER ACTION               SERVER                  BACKGROUND
     |                      |                         |
     |--Upload file--------->|                         |
     |                       |--Create queue job------>|
     |                       |                         |
     |<--Return jobId--------|                    (Job waiting)
     |    (0.1 sec)          |                         |
     |                       |                    Worker picks up
     |                       |                    Processes file
     |                       |                    (5 minutes)
     |                       |                         |
     |--Check status-------->|                         |
     |<--"completed"---------|                    Job complete!



Project Flow (detailed):

- Client (frontend) POSTs a file to `POST http://localhost:3000/fileUpload/upload` using multipart form-data (`file` field).
- Backend (`src/middlewares/upload.middlewares.js`) saves the file to `uploads/` (temporary).
- Controller (`src/controller/upload.controller.js`) generates a `jobId`, enqueues the job via `src/queues/fileQueue.js` and immediately returns the `jobId` and a `statusCheckUrl`.
- A background worker (`src/workers/fileWorker.js`) picks up the job (in-memory queue used for local development), reads and extracts the file (CSV via `csv-parser` or JSON), validates rows with Joi (`src/validate`), transforms (`src/transform`), deduplicates, and writes the processing result to `data/jobs.json` via `src/db/storage.js`.
- Processed files are moved to the `processed/` folder. The frontend polls `GET http://localhost:3000/fileUpload/status/:jobId` to get job state and final result.

How to run (local development):

1. Backend
     - cd backend
     - npm install
     - npm start
     - Backend listens on `http://localhost:3000` (uploads to `/fileUpload/upload`).

2. Frontend
     - cd frontend
     - npm install
     - npm run dev
     - Frontend dev server typically runs on `http://localhost:5173`.

Notes & Next steps:

- The current implementation uses an in-memory queue and a JSON file for job results to simplify local development. For production I should:
  - Use Redis + `bullmq` (or a managed queue) for reliable background processing.
  - Persist results in a real database (Postgres / MySQL / MongoDB) instead of `data/jobs.json`.
  - Add authentication, rate-limiting, file size/virus scanning, and stronger validation rules.

Files fixes:
- `backend/src/controller/upload.controller.js`
- `backend/src/routes/routes.upload.js`
- `backend/src/queues/fileQueue.js` (in-memory queue)
- `backend/src/workers/fileWorker.js` (processJob implementation)
- `backend/src/extract/upload.extract.js` (CSV parsing fix)
- `backend/src/transform/uploads.deuplicatoin.js` (exported function)
- `backend/src/middlewares/upload.middlewares.js` (fixed missing `path` import)
- `backend/src/load/upload.loadPg.js` (exported pool)
- `backend/src/api/api.js` (removed top-level await)
- `backend/src/db/storage.js` (new local storage)

Topics to learn (recommended order):
- Node.js core: modules, fs/promises, streams
- Express.js middleware and routing
- File uploads with `multer` and handling multipart data
- Promises, async/await, and error handling patterns
- CSV parsing with streams (`csv-parser`)
- Data validation with `Joi`
- Background job processing: in-memory vs Redis + `bullmq`
- Persistence: file-based vs relational databases (Postgres)
- CORS and connecting frontend (Vite) with backend



