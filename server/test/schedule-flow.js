// Shared by the R5-R8 tests: the steps of docs/api/05-08 ("Before you start"),
// sent as real HTTP requests to the app, plus small readers for schedule rows.
// Nothing here is a rule: each test file states its own rule and asserts it.

import assert from 'node:assert/strict';
import { call, signIn } from './helpers.js';

/** The generate request of the contract's examples (docs/api/05-schedule.md). */
export const WINDOW = { date: '2026-12-09', windowStart: '09:00', windowEnd: '11:00', duration: 20 };

/** What the seed gives each position (mock/data/setup.json). */
export const INTERVIEWER_OF = {
  'pos-content': 'u-int-content',
  'pos-comms': 'u-int-comms',
  'pos-events': 'u-int-events',
};

export async function signInAll(base) {
  const tokens = {};
  for (const name of ['exec', 'studentA', 'studentB', 'int-content', 'int-comms', 'int-events']) {
    tokens[name] = await signIn(base, name);
  }
  return tokens;
}

/** 'HH:MM' as minutes since midnight. */
export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** True when two rows have times that overlap (rows without a time never do). */
export const overlap = (a, b) =>
  a.start !== null && b.start !== null && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);

export const rowsById = (schedule) => Object.fromEntries(schedule.rows.map((r) => [r.applicationId, r]));

function expectOk(res, what) {
  assert.equal(res.status, 200, `${what}: ${res.status} ${JSON.stringify(res.body)}`);
  return res;
}

export const shortlist = async (base, token, id) =>
  expectOk(
    await call(base, `/api/applications/${id}/status`, { method: 'PATCH', token, body: { status: 'shortlisted' } }),
    `shortlist ${id}`,
  );

export const closeCampaign = async (base, token) =>
  expectOk(await call(base, '/api/campaign/close', { method: 'POST', token }), 'close the campaign');

export const generateRaw = (base, token, params = WINDOW) =>
  call(base, '/api/schedule/generate', { method: 'POST', token, body: params });

export async function generate(base, token, params = WINDOW) {
  const r = expectOk(await generateRaw(base, token, params), 'generate the draft');
  return r.body.schedule;
}

export const putRow = (base, token, id, body) =>
  call(base, `/api/schedule/rows/${id}`, { method: 'PUT', token, body });

export const resolveRaw = (base, token, id) =>
  call(base, `/api/schedule/rows/${id}/resolve`, { method: 'POST', token });

export async function resolve(base, token, id) {
  return expectOk(await resolveRaw(base, token, id), `resolve ${id}`).body.schedule;
}

export const confirmRaw = (base, token) => call(base, '/api/schedule/confirm', { method: 'POST', token });

export const readSchedule = async (base, token) =>
  expectOk(await call(base, '/api/schedule', { token }), 'read the schedule').body.schedule;

/**
 * The contract's draft: A01 and A02 shortlisted, the campaign closed (unless
 * `close` is false), generated. A01 and A02 land on 09:00 (Conflict) and A05 is
 * Unassigned.
 */
export async function draft(base, tokens, { close = true } = {}) {
  await shortlist(base, tokens.exec, 'A01');
  await shortlist(base, tokens.exec, 'A02');
  if (close) await closeCampaign(base, tokens.exec);
  return generate(base, tokens.exec);
}

/** A draft with no Conflict and no Unassigned row, saved (docs/api/06-interviews.md). */
export async function readyDraft(base, tokens) {
  await draft(base, tokens);
  await resolve(base, tokens.exec, 'A02');
  expectOk(
    await putRow(base, tokens.exec, 'A05', { start: '09:00', interviewerId: 'u-int-events', roomId: 'room-b' }),
    'assign a slot to A05',
  );
  const saved = expectOk(await call(base, '/api/schedule/save', { method: 'POST', token: tokens.exec }), 'save').body
    .schedule;
  for (const row of saved.rows) assert.equal(row.status, 'proposed', `${row.applicationId} is ready`);
  return saved;
}

/** The ready draft, confirmed: interviews and assessments can start. */
export async function confirmed(base, tokens) {
  await readyDraft(base, tokens);
  const r = expectOk(await confirmRaw(base, tokens.exec), 'confirm the schedule');
  assert.equal(r.body.schedule.status, 'confirmed');
  return r.body.schedule;
}
