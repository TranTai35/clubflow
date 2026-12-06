// R8 — Assessments and results (PA#4 rubric).
// Only the interviewer assigned to an interview submits its assessment, once,
// after the schedule is confirmed. The Executive records Pass or Fail per
// application; the applicant then sees the result on that application and an
// in-app notification.
// docs/api/06-interviews.md, 07-results.md and 08-notifications.md. Seed: mock/data/.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { pool } from '../src/db.js';
import { call, freshSeed, startApp } from './helpers.js';
import { confirmed, confirmRaw, readyDraft, signInAll } from './schedule-flow.js';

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

const assess = (token, id, body) =>
  call(app.base, `/api/interviews/${id}/assessment`, { method: 'POST', token, body });
const good = (recommendation = 'pass', score = 4) => ({ score, recommendation, comments: 'Clear answers.' });
const record = (id, decision, token = t.exec) =>
  call(app.base, `/api/applications/${id}/result`, { method: 'PUT', token, body: { decision } });
const publish = (id, token = t.exec) =>
  call(app.base, `/api/applications/${id}/result/publish`, { method: 'POST', token });
const mine = async (token) => {
  const r = await call(app.base, '/api/applications', { token });
  assert.equal(r.status, 200);
  return Object.fromEntries(r.body.items.map((a) => [a.id, a]));
};
const code = (r, status) => {
  assert.equal(r.status, status, JSON.stringify(r.body));
  return r.body?.error?.code;
};

describe('R8 — assessments', () => {
  test('R8 only the assigned interviewer submits an assessment', async () => {
    await confirmed(app.base, t);
    // A01 is a Content interview: another interviewer, the Executive and an applicant are refused.
    assert.equal(code(await assess(t['int-comms'], 'A01', good()), 403), 'FORBIDDEN');
    assert.equal(code(await assess(t.exec, 'A01', good()), 403), 'FORBIDDEN');
    assert.equal(code(await assess(t.studentA, 'A01', good()), 403), 'FORBIDDEN');

    const r = await assess(t['int-content'], 'A01', good());
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.assessment.applicationId, 'A01');
    assert.equal(r.body.assessment.interviewer.id, 'u-int-content');
    assert.equal(r.body.assessment.recommendation, 'pass');
  });

  test('R8 an assessment is submitted once and cannot be replaced', async () => {
    await confirmed(app.base, t);
    assert.equal((await assess(t['int-content'], 'A01', good('pass', 4))).status, 201);
    assert.equal(code(await assess(t['int-content'], 'A01', good('fail', 5)), 409), 'ALREADY_ASSESSED');

    const r = await call(app.base, '/api/interviews/A01', { token: t.exec });
    assert.equal(r.status, 200);
    assert.equal(r.body.interview.assessment.score, 4, 'the first assessment stays');
    assert.equal(r.body.interview.assessment.recommendation, 'pass');
  });

  test('R8 an assessment is checked: a score of 1-5, pass or fail, and comments', async () => {
    await confirmed(app.base, t);
    const r = await assess(t['int-content'], 'A01', { score: 7, recommendation: 'maybe', comments: '' });
    assert.equal(code(r, 400), 'VALIDATION_ERROR');
    for (const field of ['score', 'recommendation', 'comments']) {
      assert.ok(r.body.error.details[field], `a message for ${field}`);
    }
    const stored = await call(app.base, '/api/interviews/A01', { token: t.exec });
    assert.equal(stored.body.interview.assessment, null, 'nothing was stored');
  });

  test('R8 an assessment is refused until the schedule is confirmed', async () => {
    await readyDraft(app.base, t);
    // The schedule is only a saved draft: there is no interview to assess yet.
    const early = await assess(t['int-content'], 'A01', good());
    assert.ok([404, 409].includes(early.status), `refused before confirmation, got ${early.status}`);

    // The same request succeeds once the schedule is confirmed.
    assert.equal((await confirmRaw(app.base, t.exec)).status, 200);
    assert.equal((await assess(t['int-content'], 'A01', good())).status, 201);
  });
});

describe('R8 — results', () => {
  test('R8 the Executive records Pass or Fail, publishes it, and the applicant sees it on that application', async () => {
    await confirmed(app.base, t);
    assert.equal((await assess(t['int-content'], 'A01', good('pass'))).status, 201);
    assert.equal((await assess(t['int-comms'], 'A02', good('fail', 2))).status, 201);

    const recorded = await record('A01', 'pass');
    assert.equal(recorded.status, 200, JSON.stringify(recorded.body));
    assert.deepEqual(recorded.body.application.result, { decision: 'pass', publishedAt: null });
    assert.equal((await mine(t.studentA)).A01.result, null, 'the applicant does not see an unpublished result');

    const published = await publish('A01');
    assert.equal(published.status, 200, JSON.stringify(published.body));
    assert.ok(published.body.application.result.publishedAt);
    let seen = await mine(t.studentA);
    assert.equal(seen.A01.result.decision, 'pass');
    assert.equal(seen.A02.result, null, 'A02 is not touched by the decision on A01');

    assert.equal((await record('A02', 'fail')).status, 200);
    assert.equal((await publish('A02')).status, 200);
    seen = await mine(t.studentA);
    assert.equal(seen.A01.result.decision, 'pass');
    assert.equal(seen.A02.result.decision, 'fail');

    const interview = await call(app.base, '/api/interviews/A01', { token: t['int-content'] });
    assert.equal(interview.body.interview.result, null, 'an interviewer never sees the result');
  });

  test('R8 publishing a result sends the applicant an in-app notification', async () => {
    await confirmed(app.base, t);
    assert.equal((await record('A01', 'pass')).status, 200);
    const early = await call(app.base, '/api/notifications', { token: t.studentA });
    assert.equal(early.status, 200);
    assert.ok(!early.body.items.some((n) => n.kind === 'result'), 'nothing before publishing');

    assert.equal((await publish('A01')).status, 200);
    const later = await call(app.base, '/api/notifications', { token: t.studentA });
    const note = later.body.items.find((n) => n.kind === 'result' && n.applicationId === 'A01');
    assert.ok(note, 'a result notification for A01');
    assert.equal(note.read, false);

    const other = await call(app.base, '/api/notifications', { token: t.studentB });
    assert.ok(!other.body.items.some((n) => n.applicationId === 'A01'), 'another applicant does not get it');
  });

  test('R8 a result is refused until the schedule is confirmed', async () => {
    await readyDraft(app.base, t);
    // The draft is ready but not confirmed: the interviews are not final yet.
    assert.equal(code(await record('A03', 'pass'), 409), 'SCHEDULE_NOT_CONFIRMED');

    // The same request succeeds once the schedule is confirmed.
    assert.equal((await confirmRaw(app.base, t.exec)).status, 200);
    assert.equal((await record('A03', 'pass')).status, 200);
  });

  test('R8 an application with no interview has no result', async () => {
    await confirmed(app.base, t);
    // A06 was rejected at CV screening in the seed: it is not in the schedule.
    assert.equal(code(await record('A06', 'fail'), 409), 'NOT_SCHEDULED');
    assert.equal((await record('A03', 'fail')).status, 200);
  });

  test('R8 a published result cannot change, and nothing is published before a decision', async () => {
    await confirmed(app.base, t);
    assert.equal(code(await publish('A01'), 409), 'NO_DECISION');
    assert.equal((await record('A01', 'pass')).status, 200);
    assert.equal((await publish('A01')).status, 200);
    assert.equal(code(await record('A01', 'fail'), 409), 'RESULT_PUBLISHED');
    assert.equal(code(await publish('A01'), 409), 'RESULT_PUBLISHED');
    assert.equal((await mine(t.studentA)).A01.result.decision, 'pass');
  });

  test('R8 a decision is checked: pass or fail', async () => {
    await confirmed(app.base, t);
    const r = await record('A01', 'maybe');
    assert.equal(code(r, 400), 'VALIDATION_ERROR');
    assert.ok(r.body.error.details.decision);
  });

  test('R8 only the Executive records and publishes a result', async () => {
    await confirmed(app.base, t);
    for (const who of ['int-content', 'studentA']) {
      assert.equal((await record('A01', 'pass', t[who])).status, 403, `${who} cannot record`);
      assert.equal((await publish('A01', t[who])).status, 403, `${who} cannot publish`);
    }
    assert.equal((await record('A01', 'pass')).status, 200);
  });
});
