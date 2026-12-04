// Data access for the one campaign (docs/api/04-campaign.md): the published
// version lives in campaigns / departments / positions / slots; the Executive's
// unpublished draft is kept whole in campaigns.draft (JSONB).

import { config } from './config.js';
import { pool } from './db.js';
import { ApiError } from './errors.js';
import { toMoment } from './format.js';

export const campaignLocked = () =>
  new ApiError(409, 'CAMPAIGN_LOCKED', 'The schedule is confirmed: the campaign is read-only.');

/** The campaign row (the semester version has one campaign). `lock` takes a row lock inside a transaction. */
export async function campaignRow(db = pool, { lock = false } = {}) {
  const { rows } = await db.query(`SELECT * FROM campaigns ORDER BY id LIMIT 1${lock ? ' FOR UPDATE' : ''}`);
  if (!rows.length) throw new ApiError(404, 'NOT_FOUND', 'There is no campaign.');
  return rows[0];
}

/** The published departments with their positions, in their order. */
export async function publishedDepartments(db, campaignId) {
  const deps = await db.query('SELECT id, name FROM departments WHERE campaign_id = $1 ORDER BY sort_order, id', [campaignId]);
  const pos = await db.query(
    `SELECT p.id, p.department_id, p.title, p.quota, p.description, p.requirements
       FROM positions p JOIN departments d ON d.id = p.department_id
      WHERE d.campaign_id = $1
      ORDER BY p.sort_order, p.id`,
    [campaignId],
  );
  return deps.rows.map((d) => ({
    id: d.id,
    name: d.name,
    positions: pos.rows
      .filter((p) => p.department_id === d.id)
      .map((p) => ({ id: p.id, title: p.title, quota: p.quota, description: p.description, requirements: p.requirements })),
  }));
}

/** The published campaign as everyone reads it (GET /api/campaign). */
export async function publicCampaign(db = pool) {
  const c = await campaignRow(db);
  return {
    id: c.id,
    name: c.name,
    hostClub: c.host_club,
    description: c.description,
    opensOn: c.opens_on,
    closesOn: c.closes_on,
    interviewDate: c.interview_date,
    instructions: c.instructions,
    phase: c.phase,
    departments: await publishedDepartments(db, c.id),
  };
}

/** The Executive's editable version (GET /api/campaign/draft): the draft, or the published version when there is none. */
export async function draftCampaign(db = pool) {
  const c = await campaignRow(db);
  const content = c.draft ?? {
    name: c.name,
    hostClub: c.host_club,
    description: c.description,
    opensOn: c.opens_on,
    closesOn: c.closes_on,
    interviewDate: c.interview_date,
    instructions: c.instructions,
    departments: await publishedDepartments(db, c.id),
  };
  return {
    id: c.id,
    name: content.name,
    hostClub: content.hostClub,
    description: content.description,
    opensOn: content.opensOn,
    closesOn: content.closesOn,
    interviewDate: content.interviewDate,
    instructions: content.instructions,
    departments: content.departments,
    phase: c.phase,
    publishedAt: toMoment(c.published_at),
    draftSavedAt: toMoment(c.draft_saved_at),
    hasUnpublishedChanges: c.draft_saved_at !== null,
  };
}

/** The club's slots on the interview date (GET /api/campaign/slots). */
export async function campaignSlots(db = pool) {
  const { rows } = await db.query(
    `SELECT s.id, s.start_time, s.end_time
       FROM slots s JOIN campaigns c ON c.id = s.campaign_id
      ORDER BY s.start_time, s.id`,
  );
  return rows.map((s) => ({ id: s.id, start: s.start_time, end: s.end_time }));
}

/**
 * R2: applications are accepted only while the campaign is open: the Executive
 * has not closed it, and today (APP_TODAY when set) is between the opening and
 * the closing date.
 */
export function acceptsApplications(c) {
  const today = config.today();
  return c.phase === 'open' && today >= c.opens_on && today <= c.closes_on;
}
