// R6 — Every edit is checked again (PA#4 rubric).
// Moving A01 and A02 both to 09:00-09:20 makes both Conflict, naming each other;
// so does giving one interviewer or one room two interviews at once.
// PUT /api/schedule/rows/:applicationId and POST .../resolve,
// docs/api/05-schedule.md. Seed: mock/data/.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { pool } from '../src/db.js';
import { freshSeed, startApp } from './helpers.js';
import { draft, putRow, readSchedule, resolve, resolveRaw, rowsById, signInAll } from './schedule-flow.js';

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

/** A draft whose rows are all valid except A05 (Unassigned): A02 has been resolved. */
async function checkedDraft() {
  await draft(app.base, t);
  const schedule = await resolve(app.base, t.exec, 'A02');
  const rows = rowsById(schedule);
  assert.equal(rows.A01.status, 'proposed', 'A01 starts valid');
  assert.equal(rows.A02.status, 'proposed', 'A02 starts valid');
  assert.equal(rows.A03.status, 'proposed', 'A03 starts valid');
  assert.equal(rows.A04.status, 'proposed', 'A04 starts valid');
  return schedule;
}

const edit = async (id, body) => {
  const r = await putRow(app.base, t.exec, id, body);
  assert.equal(r.status, 200, `edit ${id}: ${JSON.stringify(r.body)}`);
  return rowsById(r.body.schedule);
};

describe('R6 — every edit is checked again', () => {
  test('R6 moving A01 and A02 both to 09:00-09:20 makes both Conflict, naming each other', async () => {
    await checkedDraft();
    const rows = await edit('A02', { start: '09:00', interviewerId: 'u-int-comms', roomId: 'room-b' });
    assert.equal(rows.A01.status, 'conflict');
    assert.equal(rows.A02.status, 'conflict');
    assert.deepEqual(rows.A01.conflictsWith, ['A02']);
    assert.deepEqual(rows.A02.conflictsWith, ['A01']);
    assert.match(rows.A01.reason, /A02/);
    assert.match(rows.A02.reason, /A01/);
  });

  test('R6 giving one interviewer two interviews at once makes both Conflict', async () => {
    await checkedDraft();
    // A02 sits at 09:40 with the Communications interviewer; A04 is moved there too.
    const rows = await edit('A04', { start: '09:40', interviewerId: 'u-int-comms', roomId: 'room-b' });
    assert.equal(rows.A02.status, 'conflict');
    assert.equal(rows.A04.status, 'conflict');
    assert.deepEqual(rows.A02.conflictsWith, ['A04']);
    assert.deepEqual(rows.A04.conflictsWith, ['A02']);
    assert.match(rows.A02.reason, /A04/);
    assert.equal(rows.A01.status, 'proposed', 'the other rows are not touched');
  });

  test('R6 giving one room two interviews at once makes both Conflict', async () => {
    await checkedDraft();
    // A03 sits at 09:20 in room-a; A04 is moved to 09:20 in room-a too.
    const rows = await edit('A04', { start: '09:20', interviewerId: 'u-int-comms', roomId: 'room-a' });
    assert.equal(rows.A03.status, 'conflict');
    assert.equal(rows.A04.status, 'conflict');
    assert.deepEqual(rows.A03.conflictsWith, ['A04']);
    assert.deepEqual(rows.A04.conflictsWith, ['A03']);
    assert.equal(typeof rows.A03.reason, 'string');
    assert.ok(rows.A03.reason.length > 0);
  });

  test('R6 an edit that breaks no rule leaves every row valid', async () => {
    await checkedDraft();
    const rows = await edit('A05', { start: '09:00', interviewerId: 'u-int-events', roomId: 'room-b' });
    assert.equal(rows.A05.status, 'proposed');
    assert.equal(rows.A05.reason, null);
    for (const row of Object.values(rows)) assert.equal(row.status, 'proposed', `${row.applicationId} stays valid`);
  });

  test('R6 an edit that breaks the rules is refused with a message per field and changes nothing', async () => {
    await checkedDraft();
    const unchanged = rowsById(await readSchedule(app.base, t.exec)).A04;
    const r = await putRow(app.base, t.exec, 'A04', { start: '10:00', interviewerId: 'u-int-content', roomId: 'room-c' });
    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
    for (const field of ['start', 'interviewerId', 'roomId']) {
      assert.ok(r.body.error.details[field], `a message for ${field}`);
    }
    assert.deepEqual(rowsById(await readSchedule(app.base, t.exec)).A04, unchanged);
  });

  test('R6 resolving a conflict moves the row to a time that overlaps nothing', async () => {
    const generated = rowsById(await draft(app.base, t));
    assert.equal(generated.A01.status, 'conflict');
    assert.equal(generated.A02.status, 'conflict');
    const rows = rowsById(await resolve(app.base, t.exec, 'A02'));
    assert.equal(rows.A02.start, '09:40');
    assert.equal(rows.A01.status, 'proposed');
    assert.equal(rows.A02.status, 'proposed');
  });

  test('R6 a row that is not in conflict cannot be resolved', async () => {
    await draft(app.base, t);
    const r = await resolveRaw(app.base, t.exec, 'A03');
    assert.equal(r.status, 409);
    assert.equal(r.body.error.code, 'NOT_IN_CONFLICT');
  });
});
