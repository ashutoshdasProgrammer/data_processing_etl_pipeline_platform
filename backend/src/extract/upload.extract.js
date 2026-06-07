const csv = require("csv-parser");
const fs = require("fs");

function extractCSV(filePath) {
  return new Promise((resolve, reject) => {
    const rows = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (row) => {
        rows.push(row);
      })
      .on("end", () => {
        resolve(rows);
      })
      .on("error", (err) => {
        reject(err);
      });
  });
}

module.exports = extractCSV;

/*
Notes:
- What was wrong: the error handler used `.on(error, ...)` which is invalid; also the function signature shadowed the `path` identifier.
- Fixes: corrected the `.on('error', ...)` call and renamed the parameter to `filePath`.
- Topics to learn: Node streams, event handlers, and Promises around stream events.
*/
