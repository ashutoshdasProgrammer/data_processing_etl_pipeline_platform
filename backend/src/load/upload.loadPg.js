/**
 * - upload in the database
 */

const { Pool } = require("pg");

const pool = new Pool({
  user: process.env.PG_USER || "postgres",
  password: process.env.PG_PASSWORD || "password",
  database: process.env.PG_DATABASE || "etl_platform",
  host: process.env.PG_HOST || "localhost",
  port: parseInt(process.env.PG_PORT) || 5432,
});

module.exports = pool;

/*
Notes:
- What was wrong: file defined a `Pool` but didn't export it; also hard-coded DB credentials made local testing brittle.
- Fixes: exported the `pool` and added support for environment variables.
- Topics to learn: using `pg` with connection configuration, environment variables, and connection pooling.
*/
