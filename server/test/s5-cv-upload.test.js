// S5 — An upload with no limits (PA#4 rubric, the five security flaws).
// A PDF of 5 MB plus one byte and an HTML file named cv.pdf sent as
// application/pdf are refused (400 or 413, in the error shape) and nothing is
// stored: the server checks that the file starts with %PDF-, not its name or
// its declared type. A real PDF named ../../index.js is stored under a name the
// server makes up, inside UPLOAD_DIR. A stored CV is served as application/pdf.

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import {
  MAX_CV_BYTES,
  applicationForm,
  applicationIds,
  call,
  freshSeed,
  pdfBytes,
  signIn,
  startApp,
  storedFiles,
} from './helpers.js';

const SEEDED_IDS = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08'];
const SRC_DIR = path.resolve(import.meta.dirname, '..', 'src');

let app;
let exec;

before(async () => {
  app = await startApp();
});
beforeEach(async () => {
  freshSeed();
  exec = await signIn(app.base, 'exec');
});
after(async () => {
  await app.close();
  await pool.end();
  freshSeed();
});

async function apply(student, options) {
  const token = await signIn(app.base, student);
  return call(app.base, '/api/applications', { method: 'POST', token, form: applicationForm(student, options) });
}

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** A refusal: 400 or 413, the one error shape, a message for the CV. */
function assertCvRefused(r) {
  assert.ok([400, 413].includes(r.status), `status ${r.status}`);
  assert.match(r.body.error.code, /^[A-Z_]+$/);
  assert.equal(typeof r.body.error.message, 'string');
  assert.match(r.body.error.details.cv ?? '', /\S/);
}

describe('S5 — CV uploads have limits', () => {
  test('S5 a PDF of 5 MB plus one byte is refused and nothing is stored', async () => {
    const files = storedFiles();
    const r = await apply('studentD', {
      positionId: 'pos-content',
      cv: { name: 'big.pdf', type: 'application/pdf', bytes: pdfBytes(MAX_CV_BYTES + 1) },
    });
    assertCvRefused(r);
    assert.deepEqual(await applicationIds(app.base, exec), SEEDED_IDS);
    assert.deepEqual(storedFiles(), files);

    // A PDF within the limit is stored.
    assert.equal((await apply('studentD', { positionId: 'pos-content' })).status, 201);
    assert.equal(storedFiles().length, files.length + 1);
  });

  test('S5 an HTML file named cv.pdf sent as application/pdf is refused and nothing is stored', async () => {
    const files = storedFiles();
    const html = Buffer.from('<!doctype html><html><body><script>alert(document.cookie)</script></body></html>');
    const r = await apply('studentD', {
      positionId: 'pos-content',
      cv: { name: 'cv.pdf', type: 'application/pdf', bytes: html },
    });
    assertCvRefused(r);
    assert.equal(r.body.error.details.cv, 'The CV must be a PDF file.');
    assert.deepEqual(await applicationIds(app.base, exec), SEEDED_IDS);
    assert.deepEqual(storedFiles(), files);

    // "%PDF" somewhere later in the file is not enough: it must start with %PDF-.
    const late = Buffer.concat([Buffer.from('<html>'), pdfBytes(1000)]);
    assertCvRefused(await apply('studentD', { positionId: 'pos-content', cv: { name: 'cv.pdf', type: 'application/pdf', bytes: late } }));
    assert.deepEqual(storedFiles(), files);

    // A real PDF sent with another type and name is judged by its bytes and stored.
    const ok = await apply('studentD', {
      positionId: 'pos-content',
      cv: { name: 'cv.bin', type: 'application/octet-stream', bytes: pdfBytes(3000) },
    });
    assert.equal(ok.status, 201);
  });

  test('S5 a real PDF named ../../index.js is stored under a name the server makes up, inside UPLOAD_DIR', async () => {
    assert.ok(!config.uploadDir.startsWith(SRC_DIR + path.sep) && config.uploadDir !== SRC_DIR, 'UPLOAD_DIR is outside server/src');

    const escaped = path.resolve(config.uploadDir, '../../index.js');
    const existedBefore = fs.existsSync(escaped);
    const srcIndex = sha256(path.join(SRC_DIR, 'index.js'));
    const files = storedFiles();
    const bytes = pdfBytes(4096);

    const r = await apply('studentD', {
      positionId: 'pos-content',
      cv: { name: '../../index.js', type: 'application/pdf', bytes },
    });
    assert.equal(r.status, 201);
    const id = r.body.application.id;

    // Exactly one new file, directly inside UPLOAD_DIR, with a name the client did not choose.
    const added = storedFiles().filter((f) => !files.includes(f));
    assert.equal(added.length, 1);
    const stored = added[0];
    assert.doesNotMatch(stored, /index|\.\.|[/\\]|\.js$/);
    assert.ok(fs.readFileSync(path.join(config.uploadDir, stored)).equals(bytes));

    // Nothing was written where the name pointed, and the server's code is untouched.
    assert.equal(fs.existsSync(escaped), existedBefore);
    assert.equal(sha256(path.join(SRC_DIR, 'index.js')), srcIndex);

    // The name shown is never a path.
    assert.doesNotMatch(r.body.application.cv.fileName, /[/\\]/);

    // The stored file comes back as a PDF, byte for byte.
    const studentD = await signIn(app.base, 'studentD');
    const cv = await call(app.base, `/api/applications/${id}/cv`, { token: studentD });
    assert.equal(cv.status, 200);
    assert.match(cv.headers.get('content-type'), /^application\/pdf/);
    assert.ok(cv.bytes.equals(bytes));
  });

  test('S5 a stored CV is served as application/pdf, only to who may open it', async () => {
    const studentA = await signIn(app.base, 'studentA');
    const own = await call(app.base, '/api/applications/A01/cv', { token: studentA });
    assert.equal(own.status, 200);
    assert.match(own.headers.get('content-type'), /^application\/pdf/);
    assert.equal(own.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(own.bytes.subarray(0, 5).equals(Buffer.from('%PDF-')));

    const byExec = await call(app.base, '/api/applications/A01/cv', { token: exec });
    assert.equal(byExec.status, 200);
    assert.match(byExec.headers.get('content-type'), /^application\/pdf/);

    // Anyone else: 401 without a token, 403 for another applicant or an
    // interviewer before the schedule is confirmed, 404 for no such application.
    const noToken = await call(app.base, '/api/applications/A01/cv');
    assert.equal(noToken.status, 401);
    assert.equal(noToken.body.error.code, 'UNAUTHENTICATED');
    const studentB = await signIn(app.base, 'studentB');
    const other = await call(app.base, '/api/applications/A01/cv', { token: studentB });
    assert.equal(other.status, 403);
    assert.equal(other.body.error.code, 'FORBIDDEN');
    const intContent = await signIn(app.base, 'int-content');
    const interviewer = await call(app.base, '/api/applications/A01/cv', { token: intContent });
    assert.equal(interviewer.status, 403);
    const missing = await call(app.base, '/api/applications/A99/cv', { token: exec });
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'NOT_FOUND');
  });
});
