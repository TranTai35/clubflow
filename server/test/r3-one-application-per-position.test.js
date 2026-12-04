// R3 — One application per position (PA#4 rubric).
// Student A applying for Content again gets 409 with the id of A01; applying for
// another position of the same campaign is allowed.
// POST /api/applications, docs/api/03-applications.md.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { pool } from '../src/db.js';
import { applicationForm, applicationIds, call, freshSeed, signIn, startApp, storedFiles } from './helpers.js';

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

const mine = async (student) => {
  const r = await call(app.base, '/api/applications', { token: await signIn(app.base, student) });
  return r.body.items.map((a) => a.id);
};

describe('R3 — one application per position', () => {
  test('R3 second application for the same position returns 409 with the id of the first', async () => {
    const files = storedFiles();
    const r = await apply('studentA', { positionId: 'pos-content', statement: 'Applying again by mistake.' });
    assert.equal(r.status, 409);
    assert.deepEqual(r.body, {
      error: {
        code: 'DUPLICATE_APPLICATION',
        message: 'You already applied for this position.',
        details: { applicationId: 'A01' },
      },
    });
    // Nothing stored: Student A still has A01 and A02, and no file was added.
    assert.deepEqual(await mine('studentA'), ['A01', 'A02']);
    assert.deepEqual(storedFiles(), files);

    // Another position of the same campaign is allowed.
    const other = await apply('studentA', { positionId: 'pos-events' });
    assert.equal(other.status, 201);
    assert.equal(other.body.application.id, 'A09');
    assert.deepEqual(await mine('studentA'), ['A01', 'A02', 'A09']);
  });

  test('R3 a new application blocks a second one for its position, with its own id', async () => {
    const first = await apply('studentE', { positionId: 'pos-comms' });
    assert.equal(first.status, 201);
    assert.equal(first.body.application.id, 'A09');

    const again = await apply('studentE', { positionId: 'pos-comms', statement: 'Applying again by mistake.' });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, 'DUPLICATE_APPLICATION');
    assert.deepEqual(again.body.error.details, { applicationId: 'A09' });
    assert.deepEqual(await applicationIds(app.base, exec), ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09']);
  });

  test('R3 the same position applied for by another student is allowed', async () => {
    // A01 is Student A's application for Content; Student D may still apply for Content.
    const r = await apply('studentD', { positionId: 'pos-content' });
    assert.equal(r.status, 201);
    assert.equal(r.body.application.position.id, 'pos-content');
    assert.equal(r.body.application.applicant.id, 'u-studentd');
  });

  test('R3 an invalid form for a position already applied for is a 400, checked before the duplicate', async () => {
    // The contract's order: body (400) before the checks against what is stored (409).
    const r = await apply('studentA', { positionId: 'pos-content', fullName: '' });
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.error.details, { fullName: 'Enter your full name.' });

    const dup = await apply('studentA', { positionId: 'pos-content' });
    assert.equal(dup.status, 409);
    assert.deepEqual(dup.body.error.details, { applicationId: 'A01' });
  });
});
