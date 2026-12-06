// The interview schedule (docs/api/05-schedule.md), Executive only:
//   GET  /api/schedule            the schedule (status none until a draft is generated)
//   POST /api/schedule/generate   R5: a new draft that follows the brief
//
// Checks in the contract's order: token (401), role (403), the schedule already
// confirmed (409), then the body (400).

import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { campaignRow } from '../campaign-data.js';
import { withTransaction } from '../db.js';
import { validationError } from '../errors.js';
import { readSchedule, interviewSetup, scheduleConfirmed, scheduleHeader, shortlistedApplications } from '../schedule-data.js';
import { DURATIONS, WINDOW_FIRST, WINDOW_LAST, planDraft, toMin } from '../schedule-rules.js';
import { bodyOf, isString } from '../validate.js';

export const scheduleRouter = express.Router();

const isClock = (v) => isString(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** The body of generate: the campaign's interview date, a window and a duration. */
function generateErrors(body, interviewDate) {
  const details = {};
  if (body.date !== interviewDate) details.date = `Interviews are on the campaign's interview date, ${interviewDate}.`;
  if (!isClock(body.windowStart) || toMin(body.windowStart) < toMin(WINDOW_FIRST) || toMin(body.windowStart) > toMin(WINDOW_LAST)) {
    details.windowStart = `Choose a start between ${WINDOW_FIRST} and ${WINDOW_LAST}.`;
  }
  if (!isClock(body.windowEnd) || toMin(body.windowEnd) > toMin(WINDOW_LAST)) {
    details.windowEnd = `Choose an end no later than ${WINDOW_LAST}.`;
  } else if (!details.windowStart && toMin(body.windowEnd) <= toMin(body.windowStart)) {
    details.windowEnd = 'The end must be later than the start.';
  }
  if (!DURATIONS.includes(body.duration)) details.duration = 'Choose 15, 20 or 30 minutes.';
  return details;
}

scheduleRouter.get('/', authenticate, requireRole('executive'), async (req, res) => {
  res.json({ schedule: await readSchedule() });
});

// R5 — makes a new draft, replacing the current one. The duration becomes the
// campaign's slot duration. An application that cannot be placed is stored as
// unassigned with its reason; it is not rejected.
scheduleRouter.post('/generate', authenticate, requireRole('executive'), async (req, res) => {
  const schedule = await withTransaction(async (db) => {
    const campaign = await campaignRow(db, { lock: true });
    const head = await scheduleHeader(db, campaign.id, { lock: true });
    if (head.status === 'confirmed') throw scheduleConfirmed();

    const body = bodyOf(req);
    const details = generateErrors(body, campaign.interview_date);
    if (Object.keys(details).length) throw validationError(details);

    const setup = await interviewSetup(db, campaign.id);
    const plan = planDraft({
      applications: await shortlistedApplications(db),
      interviewers: setup.interviewers,
      roomIds: setup.roomIds,
      windowStart: body.windowStart,
      windowEnd: body.windowEnd,
      duration: body.duration,
    });

    await db.query('DELETE FROM schedule_rows');
    for (const p of plan) {
      await db.query(
        `INSERT INTO schedule_rows (application_id, start_time, end_time, interviewer_id, room_id, unassigned_reason)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [p.applicationId, p.start ?? null, p.end ?? null, p.interviewerId ?? null, p.roomId ?? null, p.reason ?? null],
      );
    }
    await db.query('UPDATE interview_setup SET slot_duration = $1 WHERE campaign_id = $2', [body.duration, campaign.id]);
    await db.query(
      `UPDATE schedules
          SET status = 'draft', interview_date = $1, window_start = $2, window_end = $3, duration = $4,
              saved_at = NULL, confirmed_at = NULL, has_unsaved_changes = TRUE
        WHERE campaign_id = $5`,
      [body.date, body.windowStart, body.windowEnd, body.duration, campaign.id],
    );
    return readSchedule(db);
  });
  res.json({ schedule });
});
