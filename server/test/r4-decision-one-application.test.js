// R4 — A decision changes one application (PA#4 rubric).
// Shortlisting or rejecting A01 leaves A02 as it was. The internal note stays
// with the application it was written on.
// PATCH /api/applications/:id/status and PUT /api/applications/:id/note,
// docs/api/03-applications.md.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { pool } from '../src/db.js';
import { call, freshSeed, signIn, startApp } from './helpers.js';

const A01_NOTE = 'Strong writing sample. Ask about deadlines in the interview.';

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

const read = async (id) => {
  const r = await call(app.base, `/api/applications/${id}`, { token: exec });
  assert.equal(r.status, 200);
  return r.body.application;
};
const setStatus = (id, status, token = exec) =>
  call(app.base, `/api/applications/${id}/status`, { method: 'PATCH', token, body: { status } });
const setNote = (id, note, token = exec) =>
  call(app.base, `/api/applications/${id}/note`, { method: 'PUT', token, body: { note } });

describe('R4 — a decision changes one application', () => {
  test('R4 shortlisting A01 leaves A02 as it was', async () => {
    const a02 = await read('A02');
    const r = await setStatus('A01', 'shortlisted');
    assert.equal(r.status, 200);
    assert.equal(r.body.application.id, 'A01');
    assert.equal(r.body.application.status, 'shortlisted');
    assert.equal(r.body.application.note, A01_NOTE);

    assert.equal((await read('A01')).status, 'shortlisted');
    assert.deepEqual(await read('A02'), a02);
  });

  test('R4 rejecting A01 leaves A02 as it was', async () => {
    const a02 = await read('A02');
    const r = await setStatus('A01', 'rejected');
    assert.equal(r.status, 200);
    assert.equal(r.body.application.status, 'rejected');

    assert.equal((await read('A01')).status, 'rejected');
    assert.deepEqual(await read('A02'), a02);

    // The applicant sees the same: A01 rejected, A02 still submitted.
    const studentA = await signIn(app.base, 'studentA');
    const mine = await call(app.base, '/api/applications', { token: studentA });
    assert.deepEqual(
      mine.body.items.map((a) => [a.id, a.status]),
      [['A01', 'rejected'], ['A02', 'submitted']],
    );
  });

  test('R4 a decision on A02 leaves A01 and its note as they were', async () => {
    const a01 = await read('A01');
    const r = await setStatus('A02', 'shortlisted');
    assert.equal(r.status, 200);
    assert.equal(r.body.application.status, 'shortlisted');
    assert.equal(r.body.application.note, '');
    assert.deepEqual(await read('A01'), a01);
  });

  test('R4 the internal note stays with the application it was written on', async () => {
    const a02 = await read('A02');
    const r = await setNote('A01', 'Ask about the blog posts too.');
    assert.equal(r.status, 200);
    assert.equal(r.body.application.id, 'A01');
    assert.equal(r.body.application.note, 'Ask about the blog posts too.');

    assert.equal((await read('A01')).note, 'Ask about the blog posts too.');
    assert.deepEqual(await read('A02'), a02);

    const r2 = await setNote('A02', 'Good channel ideas.');
    assert.equal(r2.status, 200);
    assert.equal((await read('A02')).note, 'Good channel ideas.');
    assert.equal((await read('A01')).note, 'Ask about the blog posts too.');

    // The note never reaches the applicant.
    const studentA = await signIn(app.base, 'studentA');
    const own = await call(app.base, '/api/applications/A01', { token: studentA });
    assert.equal(own.status, 200);
    assert.equal('note' in own.body.application, false);
  });

  test('R4 a status that does not exist returns 400 and changes nothing', async () => {
    const a01 = await read('A01');
    const r = await setStatus('A01', 'accepted');
    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(Object.keys(r.body.error.details), ['status']);
    assert.deepEqual(await read('A01'), a01);

    assert.equal((await setStatus('A01', 'shortlisted')).status, 200);
  });

  test('R4 only the Executive decides or writes a note', async () => {
    const a01 = await read('A01');
    const studentA = await signIn(app.base, 'studentA');
    const s = await setStatus('A01', 'shortlisted', studentA);
    assert.equal(s.status, 403);
    assert.equal(s.body.error.code, 'FORBIDDEN');
    const n = await setNote('A01', 'I am great.', studentA);
    assert.equal(n.status, 403);
    assert.deepEqual(await read('A01'), a01);

    assert.equal((await setStatus('A01', 'shortlisted')).status, 200);
    assert.equal((await setNote('A01', 'ok')).status, 200);
  });

  test('R4 a decision on an application that does not exist returns 404', async () => {
    const r = await setStatus('A99', 'shortlisted');
    assert.equal(r.status, 404);
    assert.equal(r.body.error.code, 'NOT_FOUND');
    assert.equal((await setStatus('A01', 'shortlisted')).status, 200);
  });
});
