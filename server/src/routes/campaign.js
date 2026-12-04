// The campaign (docs/api/04-campaign.md):
//   GET  /api/campaign           public
//   GET  /api/campaign/slots     public
//   GET  /api/campaign/draft     executive
//   PUT  /api/campaign/draft     executive   Save as Draft: types and limits only
//   POST /api/campaign/publish   executive   R1: publishes only a complete campaign
//   POST /api/campaign/close     executive   closes applications (again: 200, no change)
//
// Checks in the contract's order: token (401), role (403), the campaign locked
// once the schedule is confirmed (409), the body (400), then the body against
// what is stored (409 POSITION_IN_USE).

import crypto from 'node:crypto';
import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { checkCampaign, normaliseCampaign } from '../campaign-check.js';
import {
  campaignLocked,
  campaignRow,
  campaignSlots,
  draftCampaign,
  publicCampaign,
  publishedDepartments,
} from '../campaign-data.js';
import { pool, withTransaction } from '../db.js';
import { ApiError, validationError } from '../errors.js';

export const campaignRouter = express.Router();

const PUBLISH_REFUSED = 'The campaign cannot be published yet.';
const newId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

/** Ids of departments and positions that already exist (published, or in the stored draft). */
async function knownIds(db, c) {
  const ids = new Set();
  for (const d of await publishedDepartments(db, c.id)) {
    ids.add(d.id);
    for (const p of d.positions) ids.add(p.id);
  }
  for (const d of c.draft?.departments ?? []) {
    ids.add(d.id);
    for (const p of d.positions) ids.add(p.id);
  }
  return ids;
}

async function saveDraft(db, c, body) {
  const draft = normaliseCampaign(body, { newId, known: await knownIds(db, c) });
  await db.query('UPDATE campaigns SET draft = $1, draft_saved_at = now() WHERE id = $2', [JSON.stringify(draft), c.id]);
  return draft;
}

campaignRouter.get('/', async (req, res) => {
  res.json({ campaign: await publicCampaign() });
});

campaignRouter.get('/slots', async (req, res) => {
  res.json({ items: await campaignSlots() });
});

campaignRouter.get('/draft', authenticate, requireRole('executive'), async (req, res) => {
  res.json({ campaign: await draftCampaign() });
});

campaignRouter.put('/draft', authenticate, requireRole('executive'), async (req, res) => {
  const campaign = await withTransaction(async (db) => {
    const c = await campaignRow(db, { lock: true });
    if (c.phase === 'confirmed') throw campaignLocked();
    const { typeErrors } = checkCampaign(req.body);
    if (Object.keys(typeErrors).length) throw validationError(typeErrors);
    await saveDraft(db, c, req.body);
    return draftCampaign(db);
  });
  res.json({ campaign });
});

// R1 — Publish saves the body as the draft, checks it, and publishes it only
// when it is complete. When a check fails nothing is published, the draft keeps
// the body, and the answer names every field to fix.
campaignRouter.post('/publish', authenticate, requireRole('executive'), async (req, res) => {
  const outcome = await withTransaction(async (db) => {
    const c = await campaignRow(db, { lock: true });
    if (c.phase === 'confirmed') throw campaignLocked();

    const { typeErrors, missing } = checkCampaign(req.body);
    const problems = { ...typeErrors, ...missing };
    if (Object.keys(problems).length) {
      // Kept as the draft (committed), then refused below, outside the transaction.
      if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) await saveDraft(db, c, req.body);
      return { refused: validationError(problems, PUBLISH_REFUSED) };
    }

    const draft = normaliseCampaign(req.body, { newId, known: await knownIds(db, c) });
    const kept = draft.departments.flatMap((d) => d.positions.map((p) => p.id));

    // A position that has applications cannot be removed.
    const { rows: used } = await db.query(
      `SELECT p.id, p.title, count(a.id)::int AS n
         FROM positions p
         JOIN departments d ON d.id = p.department_id
         JOIN applications a ON a.position_id = p.id
        WHERE d.campaign_id = $1 AND NOT (p.id = ANY($2::text[]))
        GROUP BY p.id, p.title
        ORDER BY p.id`,
      [c.id, kept],
    );
    if (used.length) {
      const details = Object.fromEntries(used.map((p) => [p.id, `${p.title} has ${p.n} application${p.n === 1 ? '' : 's'}.`]));
      throw new ApiError(409, 'POSITION_IN_USE', 'A position that has applications cannot be removed.', details);
    }

    await db.query(
      `UPDATE campaigns
          SET name = $1, host_club = $2, description = $3, opens_on = $4, closes_on = $5,
              interview_date = $6, instructions = $7, published_at = now(), draft = NULL, draft_saved_at = NULL
        WHERE id = $8`,
      [draft.name, draft.hostClub, draft.description, draft.opensOn, draft.closesOn, draft.interviewDate, draft.instructions, c.id],
    );
    for (const [i, d] of draft.departments.entries()) {
      await db.query(
        `INSERT INTO departments (id, campaign_id, name, sort_order) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order`,
        [d.id, c.id, d.name, i],
      );
      for (const [j, p] of d.positions.entries()) {
        await db.query(
          `INSERT INTO positions (id, department_id, title, quota, description, requirements, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO UPDATE SET department_id = EXCLUDED.department_id, title = EXCLUDED.title,
             quota = EXCLUDED.quota, description = EXCLUDED.description,
             requirements = EXCLUDED.requirements, sort_order = EXCLUDED.sort_order`,
          [p.id, d.id, p.title, p.quota, p.description, p.requirements, j],
        );
      }
    }
    // What the body no longer has (none of it has applications, checked above).
    await db.query(
      `DELETE FROM positions p USING departments d
        WHERE p.department_id = d.id AND d.campaign_id = $1 AND NOT (p.id = ANY($2::text[]))`,
      [c.id, kept],
    );
    await db.query('DELETE FROM departments WHERE campaign_id = $1 AND NOT (id = ANY($2::text[]))', [
      c.id,
      draft.departments.map((d) => d.id),
    ]);
    return { campaign: await draftCampaign(db) };
  });
  if (outcome.refused) throw outcome.refused;
  res.json({ campaign: outcome.campaign });
});

// Closing applications. Closing a closed (or confirmed) campaign changes nothing
// and answers 200 with it (04-campaign.md, ## Changes 2026-12-02).
campaignRouter.post('/close', authenticate, requireRole('executive'), async (req, res) => {
  await pool.query("UPDATE campaigns SET phase = 'closed' WHERE phase = 'open'");
  res.json({ campaign: await publicCampaign() });
});
