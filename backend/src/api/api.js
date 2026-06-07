const axios = require("axios");

async function fetchTestData() {
  const response = await axios.get("https://dummyjson.com/test");
  return response.data;
}

module.exports = fetchTestData;

/*
Notes:
- What was wrong: the file used a top-level `await` in a CommonJS module which causes a syntax/runtime error.
- Fixes: converted it into an exported async function `fetchTestData` to be called when needed.
- Topics to learn: module systems (CommonJS vs ESM), top-level await limitations, and async functions.
*/
