// R1 — A campaign publishes only when it is complete (PA#4 rubric).
// Publishing with a required field missing, a closing date before the opening
// date, or a position with no quota is refused with 400 and a message per field,
// and the campaign stays a draft. POST /api/campaign/publish, docs/api/04-campaign.md.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { pool } from '../src/db.js';
import { call, freshSeed, signIn, startApp } from './helpers.js';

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

/** The complete campaign of the contract's "publish" example. */
function completeCampaign() {
  return {
    name: 'SAB Recruitment 2026',
    hostClub: 'Student Activities Board (SAB)',
    description: "Join the team that runs SAB's campus campaigns: writing, channels and events.",
    opensOn: '2026-11-23',
    closesOn: '2026-12-04',
    interviewDate: '2026-12-09',
    instructions: 'Apply once per position. Attach your CV as a PDF (at most 5 MB) and write a statement of at most 300 words.',
    departments: [
      {
        id: 'dep-media',
        name: 'Media & Communications',
        positions: [
          { id: 'pos-content', title: 'Content', quota: 2, description: "Write posts and articles for SAB's campaigns.", requirements: 'A writing sample; good Vietnamese and English.' },
          { id: 'pos-comms', title: 'Communications', quota: 2, description: "Run SAB's channels and answer students.", requirements: 'Clear writing; can work to a posting calendar.' },
        ],
      },
      {
        id: 'dep-events',
        name: 'Events',
        positions: [
          { id: 'pos-events', title: 'Event Operations', quota: 2, description: "Plan and run SAB's events on campus.", requirements: 'Weekend availability; teamwork.' },
        ],
      },
    ],
  };
}

const publish = (body) => call(app.base, '/api/campaign/publish', { method: 'POST', token: exec, body });
const publicCampaign = async () => (await call(app.base, '/api/campaign')).body.campaign;
const draft = async () => (await call(app.base, '/api/campaign/draft', { token: exec })).body.campaign;

describe('R1 — a campaign publishes only when it is complete', () => {
  test('R1 a closing date before the opening date and a position with no title or quota return 400 per field and nothing is published', async () => {
    const published = await publicCampaign();
    assert.equal(published.closesOn, '2026-12-04');

    const body = completeCampaign();
    body.closesOn = '2026-11-20';
    body.departments[0].positions[1].title = '';
    body.departments[0].positions[1].quota = 0;
    const r = await publish(body);

    assert.equal(r.status, 400);
    assert.deepEqual(r.body, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The campaign cannot be published yet.',
        details: {
          closesOn: 'The closing date must be after the opening date.',
          'departments[0].positions[1].title': 'Enter the position title.',
          'departments[0].positions[1].quota': 'Enter a quota from 1 to 50.',
        },
      },
    });

    // The published version did not change; the body is kept as the draft.
    assert.deepEqual(await publicCampaign(), published);
    const d = await draft();
    assert.equal(d.closesOn, '2026-11-20');
    assert.equal(d.hasUnpublishedChanges, true);

    // The same campaign, complete, publishes.
    const ok = await publish(completeCampaign());
    assert.equal(ok.status, 200);
    assert.equal(ok.body.campaign.hasUnpublishedChanges, false);
    assert.equal(ok.body.campaign.draftSavedAt, null);
    assert.equal((await publicCampaign()).description, completeCampaign().description);
  });

  test('R1 required fields left empty return 400 with a message for each and the campaign stays a draft', async () => {
    const published = await publicCampaign();

    const body = completeCampaign();
    body.name = '';
    body.instructions = '   ';
    body.interviewDate = '';
    body.departments[1].name = '';
    body.departments[1].positions[0].description = '';
    const r = await publish(body);

    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(Object.keys(r.body.error.details).sort(), [
      'departments[1].name',
      'departments[1].positions[0].description',
      'instructions',
      'interviewDate',
      'name',
    ]);
    for (const message of Object.values(r.body.error.details)) assert.match(message, /\S/);

    assert.deepEqual(await publicCampaign(), published);
    assert.equal((await draft()).name, '');

    const ok = await publish(completeCampaign());
    assert.equal(ok.status, 200);
  });

  test('R1 a position with no quota or a department with no position returns 400 and nothing is published', async () => {
    const published = await publicCampaign();

    const body = completeCampaign();
    body.departments[0].positions[0].quota = null;
    body.departments.push({ id: null, name: 'Design', positions: [] });
    const r = await publish(body);

    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
    assert.equal(r.body.error.details['departments[0].positions[0].quota'], 'Enter a quota from 1 to 50.');
    assert.match(r.body.error.details['departments[2].positions'] ?? '', /\S/);
    assert.deepEqual(await publicCampaign(), published);

    // The new department with one complete position publishes, and gets ids.
    const good = completeCampaign();
    good.departments.push({
      id: null,
      name: 'Design',
      positions: [{ id: null, title: 'Graphic Design', quota: 1, description: 'Posters and banners.', requirements: 'A portfolio.' }],
    });
    const ok = await publish(good);
    assert.equal(ok.status, 200);
    const design = ok.body.campaign.departments.find((d) => d.name === 'Design');
    assert.match(design.id, /\S/);
    assert.match(design.positions[0].id, /\S/);
    assert.ok((await publicCampaign()).departments.some((d) => d.name === 'Design'));
  });

  test('R1 an interview date on or before the closing date returns 400 and nothing is published', async () => {
    const published = await publicCampaign();
    const body = completeCampaign();
    body.interviewDate = '2026-12-04';
    const r = await publish(body);
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.body.error.details), ['interviewDate']);
    assert.deepEqual(await publicCampaign(), published);

    assert.equal((await publish(completeCampaign())).status, 200);
  });

  test('R1 only the Executive publishes', async () => {
    const studentA = await signIn(app.base, 'studentA');
    const r = await call(app.base, '/api/campaign/publish', { method: 'POST', token: studentA, body: completeCampaign() });
    assert.equal(r.status, 403);
    assert.equal(r.body.error.code, 'FORBIDDEN');
    assert.equal((await publish(completeCampaign())).status, 200);
  });
});
