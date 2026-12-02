// The one place that reads process.env. Every other module imports `config`.
//
// Values come from the environment, or from server/.env when that file exists
// (Node's own process.loadEnvFile; variables already set in the environment win).
// A missing or malformed required value stops the process with the reason:
// there are no fallback secrets.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = path.join(SERVER_DIR, '.env');

if (fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const problems = [];
const read = (name) => (process.env[name] ?? '').trim();

function required(name, why) {
  const v = read(name);
  if (!v) problems.push(`${name} is not set: ${why}`);
  return v;
}

// PORT: the contract's port, 3001, unless set.
const portText = read('PORT') || '3001';
const port = Number(portText);
if (!Number.isInteger(port) || port < 1 || port > 65535) problems.push(`PORT must be a port number (got "${portText}").`);

const databaseUrl = required('DATABASE_URL', 'the server finds PostgreSQL only through it.');
if (databaseUrl && !/^postgres(ql)?:\/\//.test(databaseUrl)) problems.push('DATABASE_URL must start with postgres:// or postgresql://.');

const jwtSecret = required('JWT_SECRET', 'sign-in tokens cannot be signed without it.');

const uploadDir = path.resolve(SERVER_DIR, read('UPLOAD_DIR') || 'uploads');

// APP_TODAY: a fixed "today" so the seeded campaign stays open when marked.
const appToday = read('APP_TODAY');
if (appToday) {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(appToday) && new Date(`${appToday}T00:00:00Z`).toISOString().startsWith(appToday);
  if (!ok) problems.push(`APP_TODAY must be a real date YYYY-MM-DD, or empty (got "${appToday}").`);
}

const corsOrigin = read('CORS_ORIGIN');
if (corsOrigin && !/^https?:\/\/[^/\s]+$/.test(corsOrigin)) problems.push(`CORS_ORIGIN must be an origin like http://localhost:5173 (got "${corsOrigin}").`);

if (problems.length) {
  console.error('ClubFlow server: the configuration is not usable.');
  for (const p of problems) console.error(`  - ${p}`);
  console.error(`Set these in the environment or in ${ENV_FILE} (see server/.env.example).`);
  process.exit(1);
}

/** Today's date as YYYY-MM-DD in Vietnam time (UTC+7), or APP_TODAY when set. */
function today() {
  if (appToday) return appToday;
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

export const config = Object.freeze({
  port,
  databaseUrl,
  jwtSecret,
  uploadDir,
  appToday: appToday || null,
  corsOrigin: corsOrigin || null,
  serverDir: SERVER_DIR,
  today,
});
