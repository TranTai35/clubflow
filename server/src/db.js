// PostgreSQL connection pool. The database is found through DATABASE_URL only.

import pg from 'pg';
import { config } from './config.js';

// DATE columns come back as 'YYYY-MM-DD' text, as the contract writes dates,
// instead of a JavaScript Date shifted by the machine's time zone.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export const pool = new pg.Pool({ connectionString: config.databaseUrl });

/** Runs `fn(client)` inside one transaction; rolls back if it throws. */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
