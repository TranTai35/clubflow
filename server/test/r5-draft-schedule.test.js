// R5 — The draft schedule follows the brief (PA#4 rubric).
// Only Shortlisted applications are scheduled. Each assignment has an interviewer
// assigned to that position, a time both have free, a free room and the campaign's
// one slot duration (15, 20 or 30 minutes). The same student is never in two
// overlapping interviews. An application that cannot be placed is Unassigned with
// its reason, not rejected.
// POST /api/schedule/generate, docs/api/05-schedule.md. Seed: mock/data/.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { pool } from '../src/db.js';
import { call, freshSeed, startApp } from './helpers.js';
import {
  INTERVIEWER_OF,
  WINDOW,
  closeCampaign,
  draft,
  generate,
  generateRaw,
  overlap,
  rowsById,
  shortlist,
  signInAll,
  toMin,
} from './schedule-flow.js';

// What the seed says (mock/data/setup.json, applications.json).
const ROOMS = ['room-a', 'room-b'];
const INTERVIEWER_FREE = {
  'u-int-content': ['09:00', '11:00'],
  'u-int-comms': ['09:00', '11:00'],
  'u-int-events': ['09:00', '09:40'],
};
const CHOSEN_SLOTS = {
  A01: [['09:00', '10:00']],
  A02: [['09:00', '10:00']],
  A03: [
    ['09:00', '10:00'],
    ['10:00', '11:00'],
  ],
  A04: [['09:00', '10:00']],
  A05: [['09:00', '10:00']],
};

let app;
let t;

before(async () => {
  app = await startApp();
});
beforeEach(async () => {
  freshSeed();
  t = await signInAll(app.base);
});
after(async () => {
  await app.close();
  await pool.end();
  freshSeed();
});

const placed = (schedule) => schedule.rows.filter((r) => r.status !== 'unassigned');

describe('R5 — the draft schedule follows the brief', () => {
  test('R5 only shortlisted applications are scheduled', async () => {
    // A01 is shortlisted; A02 stays submitted; A06-A08 are rejected in the seed.
    await shortlist(app.base, t.exec, 'A01');
    await closeCampaign(app.base, t.exec);
    const schedule = await generate(app.base, t.exec);
    assert.deepEqual(schedule.rows.map((r) => r.applicationId).sort(), ['A01', 'A03', 'A04', 'A05']);
  });

  test('R5 each assignment has the position\'s interviewer, a campaign room and the slot duration', async () => {
    const schedule = await draft(app.base, t);
    const rows = placed(schedule);
    assert.ok(rows.length >= 4, 'A01-A04 are placed');
    for (const r of rows) {
      assert.equal(r.interviewer.id, INTERVIEWER_OF[r.position.id], `${r.applicationId}: interviewer of the position`);
      assert.ok(ROOMS.includes(r.room.id), `${r.applicationId}: a room of the campaign`);
      assert.equal(toMin(r.end) - toMin(r.start), 20, `${r.applicationId}: 20 minutes`);
      assert.ok(toMin(r.start) >= toMin('09:00') && toMin(r.end) <= toMin('11:00'), `${r.applicationId}: inside the window`);
    }
  });

  test('R5 an interview sits where the interviewer and the applicant are both free', async () => {
    const schedule = await draft(app.base, t);
    const rows = placed(schedule);
    assert.ok(rows.length >= 4);
    for (const r of rows) {
      const [from, to] = INTERVIEWER_FREE[r.interviewer.id];
      assert.ok(toMin(r.start) >= toMin(from) && toMin(r.end) <= toMin(to), `${r.applicationId}: the interviewer is free`);
      const fits = CHOSEN_SLOTS[r.applicationId].some(([s, e]) => toMin(r.start) >= toMin(s) && toMin(r.end) <= toMin(e));
      assert.ok(fits, `${r.applicationId}: inside a slot the applicant chose`);
    }
  });

  test('R5 the duration asked for is the one used (30 minutes)', async () => {
    await shortlist(app.base, t.exec, 'A01');
    await closeCampaign(app.base, t.exec);
    const schedule = await generate(app.base, t.exec, { ...WINDOW, duration: 30 });
    assert.equal(schedule.parameters.duration, 30);
    const rows = placed(schedule);
    assert.ok(rows.length >= 1);
    for (const r of rows) assert.equal(toMin(r.end) - toMin(r.start), 30, `${r.applicationId}: 30 minutes`);
  });

  test('R5 a window or duration that cannot work is refused with a message per field', async () => {
    const r = await generateRaw(app.base, t.exec, { date: '2026-12-10', windowStart: '11:00', windowEnd: '09:00', duration: 25 });
    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
    for (const field of ['date', 'windowEnd', 'duration']) assert.ok(r.body.error.details[field], `a message for ${field}`);
  });

  test('R5 the same student is never in two overlapping interviews', async () => {
    const schedule = await draft(app.base, t);
    const rows = rowsById(schedule);
    // Student A has A01 and A02, both able to sit at 09:00: the draft must show it.
    assert.equal(rows.A01.status, 'conflict');
    assert.equal(rows.A02.status, 'conflict');
    assert.deepEqual(rows.A01.conflictsWith, ['A02']);
    assert.deepEqual(rows.A02.conflictsWith, ['A01']);
    // No overlap of one applicant is left as a valid assignment.
    for (const a of schedule.rows) {
      for (const b of schedule.rows) {
        if (a.applicationId >= b.applicationId || a.applicant.id !== b.applicant.id || !overlap(a, b)) continue;
        assert.equal(a.status, 'conflict', `${a.applicationId} overlaps ${b.applicationId}`);
        assert.equal(b.status, 'conflict', `${b.applicationId} overlaps ${a.applicationId}`);
      }
    }
  });

  test('R5 one interviewer or one room is never given two interviews at once as valid assignments', async () => {
    const schedule = await draft(app.base, t);
    const valid = schedule.rows.filter((r) => r.status === 'proposed');
    assert.ok(valid.length >= 2, 'A03 and A04 are proposed');
    for (const a of valid) {
      for (const b of valid) {
        if (a.applicationId >= b.applicationId || !overlap(a, b)) continue;
        assert.notEqual(a.room.id, b.room.id, `${a.applicationId} and ${b.applicationId} share a room`);
        assert.notEqual(a.interviewer.id, b.interviewer.id, `${a.applicationId} and ${b.applicationId} share an interviewer`);
      }
    }
  });

  test('R5 an application that cannot be placed is Unassigned with its reason, not rejected', async () => {
    const schedule = await draft(app.base, t);
    const a05 = rowsById(schedule).A05;
    assert.equal(a05.status, 'unassigned');
    assert.equal(a05.start, null);
    assert.equal(a05.interviewer, null);
    assert.equal(a05.room, null);
    assert.equal(typeof a05.reason, 'string');
    assert.ok(a05.reason.length > 0, 'the reason says why');

    const r = await call(app.base, '/api/applications/A05', { token: t.exec });
    assert.equal(r.status, 200);
    assert.equal(r.body.application.status, 'shortlisted', 'not rejected');
  });
});
