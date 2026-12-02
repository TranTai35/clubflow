// Starts the ClubFlow API: checks the database, then listens on PORT.

import fs from 'node:fs';
import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';

try {
  await pool.query('SELECT 1 FROM users LIMIT 1');
} catch (err) {
  console.error('ClubFlow server: cannot use the database at DATABASE_URL.');
  console.error(`  ${err.message}`);
  console.error('  Is PostgreSQL running, and has `npm run seed` been run?');
  process.exit(1);
}

fs.mkdirSync(config.uploadDir, { recursive: true });

const server = createApp().listen(config.port, () => {
  console.log(`ClubFlow API on http://localhost:${config.port}${config.appToday ? ` (today = ${config.appToday})` : ''}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => pool.end().then(() => process.exit(0)));
  });
}
