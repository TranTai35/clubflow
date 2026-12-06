// R2 — An application is checked before it is stored (PA#4 rubric).
// The CV is a PDF of at most 5 MB, the statement at most 300 words, the
// availability only from the club's slots, the campaign open. Otherwise the
// answer says what is wrong and nothing is stored.
// POST /api/applications, docs/api/03-applications.md and 04-campaign.md.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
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

const SEEDED_IDS = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08'];
const words = (n) => Array.from({ length: n }, () => 'word').join(' ');

async function apply(student, options) {
  const token = await signIn(app.base, student);
  return call(app.base, '/api/applications', { method: 'POST', token, form: applicationForm(student, options) });
}

/** Nothing new in the database or in UPLOAD_DIR since `files` was taken. */
async function assertNothingStored(files) {
  assert.deepEqual(await applicationIds(app.base, exec), SEEDED_IDS);
  assert.deepEqual(storedFiles(), files);
}

describe('R2 — an application is checked before it is stored', () => {
  test('R2 an application that passes every check is stored and answered with 201', async () => {
    const files = storedFiles();
    const r = await apply('studentE', {
      positionId: 'pos-comms',
      statement: 'I ran the newsletter of my high school and want to keep writing for students.',
      availability: ['slot-0900', 'slot-1000'],
      cv: { name: 'mai-linh-cv.pdf', type: 'application/pdf', bytes: pdfBytes(122880) },
    });

    assert.equal(r.status, 201);
    const a = r.body.application;
    assert.equal(a.id, 'A09');
    assert.deepEqual(a.applicant, { id: 'u-studente', name: 'Vũ Mai Linh', studentId: '24120005', email: 'studente@clubflow.test' });
    assert.deepEqual(a.position, { id: 'pos-comms', title: 'Communications', department: 'Media & Communications' });
    assert.equal(a.status, 'submitted');
    assert.equal(a.interview, null);
    assert.equal(a.result, null);
    assert.match(a.submittedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/);
    assert.deepEqual(a.availability, [
      { id: 'slot-0900', start: '09:00', end: '10:00' },
      { id: 'slot-1000', start: '10:00', end: '11:00' },
    ]);
    assert.deepEqual(a.cv, { fileName: 'mai-linh-cv.pdf', size: 122880 });
    assert.equal('note' in a, false);

    assert.deepEqual(await applicationIds(app.base, exec), [...SEEDED_IDS, 'A09']);
    assert.equal(storedFiles().length, files.length + 1);
  });

  test('R2 a statement over 300 words returns 400 and nothing is stored', async () => {
    const files = storedFiles();
    const r = await apply('studentD', { positionId: 'pos-content', statement: words(301) });
    assert.equal(r.status, 400);
    assert.deepEqual(r.body, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some fields need attention.',
        details: { statement: 'Keep the statement to 300 words or fewer (it has 301).' },
      },
    });
    await assertNothingStored(files);

    // 300 words is allowed.
    assert.equal((await apply('studentD', { positionId: 'pos-content', statement: words(300) })).status, 201);
  });

  test('R2 a slot that is not one of the club\'s, or no slot, returns 400 and nothing is stored', async () => {
    const files = storedFiles();

    const unknown = await apply('studentD', { positionId: 'pos-content', availability: ['slot-0900', 'slot-2200'] });
    assert.equal(unknown.status, 400);
    assert.equal(unknown.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(Object.keys(unknown.body.error.details), ['availability']);
    assert.match(unknown.body.error.details.availability, /\S/);

    const none = await apply('studentD', { positionId: 'pos-content', availability: [] });
    assert.equal(none.status, 400);
    assert.equal(none.body.error.details.availability, 'Choose at least one time you are available.');
    await assertNothingStored(files);

    const ok = await apply('studentD', { positionId: 'pos-content', availability: ['slot-1300', 'slot-1400'] });
    assert.equal(ok.status, 201);
    assert.deepEqual(ok.body.application.availability.map((s) => s.id), ['slot-1300', 'slot-1400']);
  });

  test('R2 missing or malformed fields return 400 with one message per field and nothing is stored', async () => {
    const files = storedFiles();
    const r = await apply('studentD', { positionId: 'pos-content', fullName: '', studentId: '2412', availability: [] });
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.error.details, {
      fullName: 'Enter your full name.',
      studentId: 'Enter your 8-digit student ID.',
      availability: 'Choose at least one time you are available.',
    });
    await assertNothingStored(files);

    assert.equal((await apply('studentD', { positionId: 'pos-content' })).status, 201);
  });

  test('R2 a CV over 5 MB returns 400 for the CV and nothing is stored; exactly 5 MB is accepted', async () => {
    const files = storedFiles();
    const big = await apply('studentD', {
      positionId: 'pos-content',
      cv: { name: 'big-cv.pdf', type: 'application/pdf', bytes: pdfBytes(MAX_CV_BYTES + 1) },
    });
    assert.equal(big.status, 400);
    assert.equal(big.body.error.code, 'VALIDATION_ERROR');
    assert.equal(big.body.error.details.cv, 'The CV must be at most 5 MB.');
    await assertNothingStored(files);

    const ok = await apply('studentD', {
      positionId: 'pos-content',
      cv: { name: 'exact-cv.pdf', type: 'application/pdf', bytes: pdfBytes(MAX_CV_BYTES) },
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.application.cv.size, MAX_CV_BYTES);
  });

  test('R2 a CV that is not a PDF returns 400 and nothing is stored', async () => {
    const files = storedFiles();
    const docx = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), Buffer.alloc(4000, 1)]);
    const r = await apply('studentD', {
      positionId: 'pos-content',
      cv: { name: 'cv.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes: docx },
    });
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.error.details, { cv: 'The CV must be a PDF file.' });
    await assertNothingStored(files);

    assert.equal((await apply('studentD', { positionId: 'pos-content' })).status, 201);
  });

  test('R2 applying after the campaign is closed returns 409 CAMPAIGN_CLOSED and nothing is stored', async () => {
    // While the campaign is open, an application is accepted.
    assert.equal((await apply('studentE', { positionId: 'pos-comms' })).status, 201);

    const closed = await call(app.base, '/api/campaign/close', { method: 'POST', token: exec });
    assert.equal(closed.status, 200);
    assert.equal(closed.body.campaign.phase, 'closed');

    const files = storedFiles();
    const r = await apply('studentB', { positionId: 'pos-comms', availability: ['slot-1000'] });
    assert.equal(r.status, 409);
    assert.deepEqual(r.body, {
      error: { code: 'CAMPAIGN_CLOSED', message: 'Applications for this campaign are closed.', details: {} },
    });
    assert.deepEqual(await applicationIds(app.base, exec), [...SEEDED_IDS, 'A09']);
    assert.deepEqual(storedFiles(), files);
  });
});
