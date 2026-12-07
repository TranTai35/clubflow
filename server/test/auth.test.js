// Sign-in, the two middlewares, and S1–S4 on the real server and database.
//
//   npm test        (needs server/.env: DATABASE_URL, JWT_SECRET)
//
// Node's own test runner (node:test), no extra dependency. The file seeds the
// database itself before its first test, so it runs on an empty database as well
// as on a used one. Seeding drops the ClubFlow tables: point DATABASE_URL at a
// database you can rebuild.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { seed } from '../scripts/seed.js';

let server;
let base;

before(async () => {
  await seed();
  server = createApp({ corsOrigin: null }).listen(0); // S3 tests start their own with an origin
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

async function call(pathname, { method = 'GET', token, headers = {}, body } = {}) {
  const h = { ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  if (body !== undefined) h['content-type'] = 'application/json';
  const res = await fetch(base + pathname, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
}

async function signIn(name) {
  const r = await call('/api/auth/login', { method: 'POST', body: { email: `${name}@clubflow.test`, password: `${name}-demo` } });
  assert.equal(r.status, 200, `sign-in as ${name}`);
  return r.body.token;
}

const UNAUTHENTICATED = { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.', details: {} } };
const FORBIDDEN = { error: { code: 'FORBIDDEN', message: 'Your role cannot do this.', details: {} } };

describe('POST /api/auth/login', () => {
  test('a demo account gets a token and its user', async () => {
    const r = await call('/api/auth/login', { method: 'POST', body: { email: 'studenta@clubflow.test', password: 'studenta-demo' } });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.user, { id: 'u-studenta', name: 'Student A', role: 'applicant' });
    assert.equal(jwt.verify(r.body.token, config.jwtSecret).sub, 'u-studenta');
  });

  test('the token expires within 24 hours of sign-in', async () => {
    const r = await call('/api/auth/login', { method: 'POST', body: { email: 'studenta@clubflow.test', password: 'studenta-demo' } });
    assert.equal(r.status, 200);
    const { iat, exp } = jwt.verify(r.body.token, config.jwtSecret);
    assert.ok(Number.isInteger(exp), 'the token has an exp');
    assert.ok(exp - iat <= 24 * 60 * 60, `exp is ${exp - iat} s after iat; the limit is 86400 s`);
  });

  test('the e-mail is matched without regard to case', async () => {
    const r = await call('/api/auth/login', { method: 'POST', body: { email: 'Exec@ClubFlow.TEST', password: 'exec-demo' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.role, 'executive');
  });

  test('a wrong password and an unknown e-mail get the same 401', async () => {
    const expected = { error: { code: 'INVALID_CREDENTIALS', message: 'The e-mail or the password is wrong.', details: {} } };
    for (const body of [
      { email: 'studenta@clubflow.test', password: 'wrong-password' },
      { email: 'nobody@clubflow.test', password: 'studenta-demo' },
    ]) {
      const r = await call('/api/auth/login', { method: 'POST', body });
      assert.equal(r.status, 401);
      assert.deepEqual(r.body, expected);
    }
  });

  test('missing or malformed fields get 400 with one message per field', async () => {
    const r = await call('/api/auth/login', { method: 'POST', body: { email: 'not-an-email', password: '' } });
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.error.details, { email: 'Enter an e-mail address.', password: 'Enter your password.' });

    for (const body of [[], 'text', { email: 42, password: 42 }, { email: 'a@b.c', password: 'x'.repeat(101) }]) {
      const bad = await call('/api/auth/login', { method: 'POST', body });
      assert.equal(bad.status, 400, JSON.stringify(body));
      assert.equal(bad.body.error.code, 'VALIDATION_ERROR');
    }
  });

  test('a body that is not JSON gets 400 in the error shape', async () => {
    const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'VALIDATION_ERROR');
  });
});

describe('authenticate: 401 for every token the server did not issue', () => {
  const forged = {
    'no Authorization header': undefined,
    'not a Bearer header': 'Basic ZXhlYzpleGVjLWRlbW8=',
    'the mock token format': 'Bearer token-u-exec',
    'alg none': `Bearer ${jwt.sign({ role: 'executive' }, null, { algorithm: 'none', subject: 'u-exec' })}`,
    'another secret': `Bearer ${jwt.sign({ role: 'executive' }, 'a-guessed-secret', { subject: 'u-exec' })}`,
    'expired': `Bearer ${jwt.sign({ role: 'executive', exp: Math.floor(Date.now() / 1000) - 60 }, config.jwtSecret, { subject: 'u-exec' })}`,
    'an account that does not exist': `Bearer ${jwt.sign({ role: 'executive' }, config.jwtSecret, { subject: 'u-nobody' })}`,
  };
  for (const [name, header] of Object.entries(forged)) {
    test(name, async () => {
      const r = await call('/api/applications', { headers: header ? { authorization: header } : {} });
      assert.equal(r.status, 401);
      assert.deepEqual(r.body, UNAUTHENTICATED);
    });
  }

  test('the role comes from the database, not from the token', async () => {
    const token = jwt.sign({ role: 'executive' }, config.jwtSecret, { subject: 'u-studenta' });
    const r = await call('/api/applications', { token });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.items.map((a) => a.id), ['A01', 'A02']);
  });
});

describe('requireRole and S4 (own applications, no internal note)', () => {
  let exec;
  let studentA;
  let studentB;
  let interviewer;
  before(async () => {
    [exec, studentA, studentB, interviewer] = await Promise.all(['exec', 'studenta', 'studentb', 'int-content'].map(signIn));
  });

  test('S4: an interviewer may not list or open applications', async () => {
    for (const p of ['/api/applications', '/api/applications/A01']) {
      const r = await call(p, { token: interviewer });
      assert.equal(r.status, 403);
      assert.deepEqual(r.body, FORBIDDEN);
    }
  });

  test('S4: the Executive lists all eight; each applicant only their own', async () => {
    assert.deepEqual((await call('/api/applications', { token: exec })).body.items.map((a) => a.id), ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08']);
    assert.deepEqual((await call('/api/applications', { token: studentA })).body.items.map((a) => a.id), ['A01', 'A02']);
    assert.deepEqual((await call('/api/applications', { token: studentB })).body.items.map((a) => a.id), ['A03', 'A08']);
  });

  test("S4: an applicant cannot open another applicant's application", async () => {
    const r = await call('/api/applications/A03', { token: studentA });
    assert.equal(r.status, 403);
    assert.deepEqual(r.body, FORBIDDEN);
  });

  test('S4: the internal note reaches the Executive and no one else', async () => {
    const asExec = await call('/api/applications/A01', { token: exec });
    assert.equal(asExec.body.application.note, 'Strong writing sample. Ask about deadlines in the interview.');

    const asOwner = await call('/api/applications/A01', { token: studentA });
    assert.equal(asOwner.status, 200);
    assert.equal('note' in asOwner.body.application, false);
    assert.doesNotMatch(JSON.stringify(asOwner.body), /Strong writing sample/);

    // Lists carry summaries, which never have the note, even for the Executive.
    for (const token of [exec, studentA]) {
      assert.doesNotMatch(JSON.stringify((await call('/api/applications', { token })).body), /"note"|Strong writing sample/);
    }
  });

  test('dates and moments are written as the contract writes them', async () => {
    const a = (await call('/api/applications/A01', { token: studentA })).body.application;
    assert.equal(a.submittedAt, '2026-11-24T09:12:00+07:00');
    assert.deepEqual(a.availability, [{ id: 'slot-0900', start: '09:00', end: '10:00' }]);
  });

  test('S1: SQL in an id or an e-mail is only data', async () => {
    const r = await call(`/api/applications/${encodeURIComponent("A01' OR '1'='1")}`, { token: exec });
    assert.equal(r.status, 404);
    const login = await call('/api/auth/login', { method: 'POST', body: { email: "x'--@a.b", password: "' OR '1'='1" } });
    assert.equal(login.status, 401);
  });
});

const SERVER_DIR = path.resolve(import.meta.dirname, '..');
const SRC = path.join(SERVER_DIR, 'src');
const SOURCE_FILES = fs.readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join(SRC, f));

describe('S1: no query built from strings', () => {
  test('S1: queries never splice a request value into SQL', () => {
    for (const f of SOURCE_FILES) {
      const code = fs.readFileSync(f, 'utf8');
      assert.doesNotMatch(code, /query\(`[^`]*\$\{(?:req|id|email|user|body)/, `${f} builds SQL from a request value`);
      assert.doesNotMatch(code, /query\([^)]*\+\s*(?:req|id|email)/, `${f} concatenates SQL`);
    }
  });
});

describe('S2: no secret in the code', () => {
  test('S2: the server stops with the reason when JWT_SECRET is missing', () => {
    // Empty in the environment wins over server/.env (process.loadEnvFile does not overwrite).
    const run = spawnSync(process.execPath, ['src/index.js'], {
      cwd: SERVER_DIR,
      env: { ...process.env, JWT_SECRET: '' },
      encoding: 'utf8',
      timeout: 10000,
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /JWT_SECRET is not set/);
  });

  test('S2: no fallback secret in the source, no .env file in git', () => {
    for (const f of SOURCE_FILES) {
      assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /JWT_SECRET\s*(\|\||\?\?)|jwtSecret\s*(\|\||\?\?)/, `${f} has a fallback secret`);
    }
    const tracked = spawnSync('git', ['ls-files'], { cwd: SERVER_DIR, encoding: 'utf8' }).stdout.split('\n');
    assert.deepEqual(tracked.filter((f) => /(^|\/)\.env$/.test(f)), []);
  });
});

describe('S3: no open CORS', () => {
  const ALLOWED = 'http://localhost:5173';
  let corsServer;
  let corsBase;
  before(async () => {
    corsServer = createApp({ corsOrigin: ALLOWED }).listen(0);
    await new Promise((resolve) => corsServer.once('listening', resolve));
    corsBase = `http://localhost:${corsServer.address().port}`;
  });
  after(() => new Promise((resolve) => corsServer.close(resolve)));

  const preflight = (base, origin) =>
    fetch(`${base}/api/applications`, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'GET' } });

  test('S3: only CORS_ORIGIN gets Access-Control-Allow-Origin', async () => {
    const ok = await fetch(`${corsBase}/api/applications`, { headers: { origin: ALLOWED } });
    assert.equal(ok.headers.get('access-control-allow-origin'), ALLOWED);
    const other = await fetch(`${corsBase}/api/applications`, { headers: { origin: 'http://evil.example' } });
    assert.equal(other.headers.get('access-control-allow-origin'), null);
  });

  test('S3: a preflight from another origin is refused, from CORS_ORIGIN accepted', async () => {
    const other = await preflight(corsBase, 'http://evil.example');
    assert.equal(other.status, 403);
    assert.equal(other.headers.get('access-control-allow-origin'), null);
    const ok = await preflight(corsBase, ALLOWED);
    assert.equal(ok.status, 204);
    assert.equal(ok.headers.get('access-control-allow-origin'), ALLOWED);
  });

  test('S3: without CORS_ORIGIN no origin gets a CORS header', async () => {
    const r = await fetch(`${base}/api/applications`, { headers: { origin: ALLOWED } });
    assert.equal(r.headers.get('access-control-allow-origin'), null);
  });

  test('S3: no cors package and no wildcard origin in the source', () => {
    for (const f of SOURCE_FILES) {
      assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /from 'cors'|require\('cors'\)|Allow-Origin', '\*'/, `${f} opens CORS`);
    }
  });
});
