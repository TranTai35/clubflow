// R7 — Confirmation has conditions, and then nothing changes (PA#4 rubric).
// Approve & Confirm is refused with 409, naming the applications, unless
// applications are closed, every application is reviewed, every Shortlisted
// application has a valid assignment and no Conflict remains. After confirmation,
// changing the campaign, an application or the schedule is refused with 409.
// POST /api/schedule/confirm, docs/api/05-schedule.md. Seed: mock/data/.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { pool } from '../src/db.js';
import { call, freshSeed, startApp } from './helpers.js';
import {
  closeCampaign,
  confirmRaw,
  confirmed,
  draft,
  generate,
  generateRaw,
  putRow,
  readSchedule,
  readyDraft,
  resolve,
  shortlist,
  signInAll,
} from './schedule-flow.js';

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

const refused = (r, code) => {
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error.code, code);
  return r.body.error.details;
};

describe('R7 — confirmation has conditions', () => {
  test('R7 confirmation is refused with 409 while applications are still open', async () => {
    await draft(app.base, t, { close: false });
    const details = refused(await confirmRaw(app.base, t.exec), 'SCHEDULE_NOT_READY');
    assert.ok(details.campaign, 'the campaign is named');
    assert.equal((await readSchedule(app.base, t.exec)).status, 'draft');

    // Once the campaign is closed and the draft is ready, the same request succeeds.
    await closeCampaign(app.base, t.exec);
    await resolve(app.base, t.exec, 'A02');
    const fixed = await putRow(app.base, t.exec, 'A05', { start: '09:00', interviewerId: 'u-int-events', roomId: 'room-b' });
    assert.equal(fixed.status, 200);
    const r = await confirmRaw(app.base, t.exec);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.schedule.status, 'confirmed');
  });

  test('R7 confirmation is refused with 409 naming every conflict and every unassigned application', async () => {
    await draft(app.base, t);
    const details = refused(await confirmRaw(app.base, t.exec), 'SCHEDULE_NOT_READY');
    assert.match(details.A01, /^Conflict/);
    assert.match(details.A02, /^Conflict/);
    assert.match(details.A05, /^Unassigned/);
    assert.equal((await readSchedule(app.base, t.exec)).status, 'draft', 'still a draft');
  });

  test('R7 confirmation is refused with 409 while an application is still submitted', async () => {
    // A01 is shortlisted; A02 is left at "submitted" and has not been reviewed.
    await shortlist(app.base, t.exec, 'A01');
    await closeCampaign(app.base, t.exec);
    await generate(app.base, t.exec);
    const details = refused(await confirmRaw(app.base, t.exec), 'SCHEDULE_NOT_READY');
    assert.ok(details.A02, 'A02 is named');
  });

  test('R7 confirmation without a draft is refused with 409', async () => {
    await closeCampaign(app.base, t.exec);
    refused(await confirmRaw(app.base, t.exec), 'NO_DRAFT');
  });

  test('R7 a ready schedule is confirmed', async () => {
    await readyDraft(app.base, t);
    const r = await confirmRaw(app.base, t.exec);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.schedule.status, 'confirmed');
    assert.ok(r.body.schedule.confirmedAt, 'the moment of confirmation');
    for (const row of r.body.schedule.rows) assert.equal(row.status, 'proposed');
  });

  test('R7 only the Executive confirms', async () => {
    await readyDraft(app.base, t);
    for (const who of ['studentA', 'int-content']) {
      const r = await confirmRaw(app.base, t[who]);
      assert.equal(r.status, 403, `${who} is refused`);
    }
    assert.equal((await confirmRaw(app.base, t.exec)).status, 200);
  });

  test('R7 confirming twice is refused with 409', async () => {
    await confirmed(app.base, t);
    refused(await confirmRaw(app.base, t.exec), 'SCHEDULE_CONFIRMED');
  });
});

describe('R7 — then nothing changes', () => {
  test('R7 after confirmation generating a new draft is refused with 409', async () => {
    await confirmed(app.base, t);
    const unchanged = await readSchedule(app.base, t.exec);
    refused(await generateRaw(app.base, t.exec), 'SCHEDULE_CONFIRMED');
    assert.deepEqual((await readSchedule(app.base, t.exec)).rows, unchanged.rows);
  });

  test('R7 after confirmation editing a row is refused with 409', async () => {
    await confirmed(app.base, t);
    const unchanged = await readSchedule(app.base, t.exec);
    refused(await putRow(app.base, t.exec, 'A01', { start: '09:20', interviewerId: 'u-int-content', roomId: 'room-a' }), 'SCHEDULE_CONFIRMED');
    assert.deepEqual((await readSchedule(app.base, t.exec)).rows, unchanged.rows);
  });

  test('R7 after confirmation saving the draft is refused with 409', async () => {
    await confirmed(app.base, t);
    refused(await call(app.base, '/api/schedule/save', { method: 'POST', token: t.exec }), 'SCHEDULE_CONFIRMED');
  });

  test('R7 after confirmation changing the campaign is refused with 409', async () => {
    await confirmed(app.base, t);
    const r = await call(app.base, '/api/campaign/publish', {
      method: 'POST',
      token: t.exec,
      body: {
        name: 'SAB Recruitment 2026',
        hostClub: 'SAB',
        description: 'x',
        opensOn: '2026-11-23',
        closesOn: '2026-12-04',
        interviewDate: '2026-12-09',
        instructions: 'x',
        departments: [],
      },
    });
    refused(r, 'CAMPAIGN_LOCKED');
  });

  test('R7 after confirmation changing the interview setup is refused with 409', async () => {
    await confirmed(app.base, t);
    const r = await call(app.base, '/api/interview-setup', {
      method: 'PUT',
      token: t.exec,
      body: { slotDuration: 30, roomIds: ['room-a'], interviewers: [] },
    });
    refused(r, 'CAMPAIGN_LOCKED');
  });

  test('R7 after confirmation changing an application is refused with 409', async () => {
    await confirmed(app.base, t);
    const r = await call(app.base, '/api/applications/A01/status', {
      method: 'PATCH',
      token: t.exec,
      body: { status: 'rejected' },
    });
    refused(r, 'CAMPAIGN_LOCKED');
    const a01 = await call(app.base, '/api/applications/A01', { token: t.exec });
    assert.equal(a01.body.application.status, 'shortlisted', 'A01 is as it was');
  });
});
