// The interview schedule (docs/api/05-schedule.md), Executive only:
//   GET  /api/schedule            the schedule (status none until a draft is generated)
//   POST /api/schedule/generate   R5: a new draft that follows the brief
//   PUT  /api/schedule/rows/:applicationId           R6: edit a row; the draft is checked again
//   POST /api/schedule/rows/:applicationId/resolve   R6: move a Conflict row to a free time
//   POST /api/schedule/save      Save Changes: the draft stays a draft
//   POST /api/schedule/confirm   R7: Approve & Confirm, only when the schedule is ready
//
// Checks in the contract's order: token (401), role (403), the schedule already
// confirmed (409), no draft (409), the row (404), then the body (400).

import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { campaignRow } from '../campaign-data.js';
import { withTransaction } from '../db.js';
import { notify } from '../notifications.js';
import { ApiError, validationError } from '../errors.js';
import {
  interviewSetup,
  loadRows,
  noDraft,
  readSchedule,
  rowNotFound,
  scheduleConfirmed,
  scheduleHeader,
  shortlistedApplications,
} from '../schedule-data.js';
import {
  DURATIONS,
  WINDOW_FIRST,
  WINDOW_LAST,
  checkRows,
  editProblems,
  findFreeTime,
  isClock,
  planDraft,
  toHHMM,
  toMin,
} from '../schedule-rules.js';
import { bodyOf, isApplicationId } from '../validate.js';

export const scheduleRouter = express.Router();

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

/**
 * What an edit or a resolve works on, with the schedule row locked: the draft must
 * exist and not be confirmed, and the application must have a row.
 * Returns what the row's checks need.
 */
async function draftRow(db, applicationId) {
  const campaign = await campaignRow(db, { lock: true });
  const head = await scheduleHeader(db, campaign.id, { lock: true });
  if (head.status === 'confirmed') throw scheduleConfirmed();
  if (head.status !== 'draft') throw noDraft();

  const rows = await loadRows(db);
  const row = isApplicationId(applicationId) ? rows.find((r) => r.application_id === applicationId) : undefined;
  if (!row) throw rowNotFound();

  const setup = await interviewSetup(db, campaign.id);
  const app = (await shortlistedApplications(db)).find((a) => a.id === applicationId);
  return { campaign, head, rows, row, setup, slots: app?.slots ?? [] };
}

const moveRow = (db, applicationId, { start, end, interviewerId, roomId }) =>
  db.query(
    `UPDATE schedule_rows
        SET start_time = $1, end_time = $2, interviewer_id = $3, room_id = $4, unassigned_reason = NULL
      WHERE application_id = $5`,
    [start, end, interviewerId, roomId, applicationId],
  );

const markChanged = (db, campaignId) => db.query('UPDATE schedules SET has_unsaved_changes = TRUE WHERE campaign_id = $1', [campaignId]);

// R6 — Edit (or + Assign Slot). The values are checked field by field; when they
// pass, the row is stored and the whole draft is checked again by readSchedule:
// the answer can make this row and the rows it touches Conflict.
scheduleRouter.put('/rows/:applicationId', authenticate, requireRole('executive'), async (req, res) => {
  const schedule = await withTransaction(async (db) => {
    const { campaign, head, row, setup, slots } = await draftRow(db, req.params.applicationId);
    const body = bodyOf(req);
    const details = editProblems(body, {
      windowStart: head.window_start,
      windowEnd: head.window_end,
      duration: head.duration,
      applicantName: row.applicant_name,
      positionId: row.position_id,
      positionTitle: row.position_title,
      slots,
      interviewers: setup.interviewers,
      roomIds: setup.roomIds,
      rooms: setup.rooms,
    });
    if (Object.keys(details).length) throw validationError(details);

    await moveRow(db, row.application_id, {
      start: body.start,
      end: toHHMM(toMin(body.start) + head.duration),
      interviewerId: body.interviewerId,
      roomId: body.roomId,
    });
    await markChanged(db, campaign.id);
    return readSchedule(db);
  });
  res.json({ schedule });
});

// R6 — Resolve: moves a Conflict row to the first time, interviewer and room that
// overlap nothing.
scheduleRouter.post('/rows/:applicationId/resolve', authenticate, requireRole('executive'), async (req, res) => {
  const schedule = await withTransaction(async (db) => {
    const { campaign, head, rows, row, setup, slots } = await draftRow(db, req.params.applicationId);

    const checked = checkRows(
      rows.map((r) => ({
        applicationId: r.application_id,
        applicantId: r.applicant_id,
        applicantName: r.applicant_name,
        start: r.start_time,
        end: r.end_time,
        interviewerId: r.interviewer_id,
        interviewerName: r.interviewer_name,
        roomId: r.room_id,
        roomName: r.room_name,
        reason: r.unassigned_reason,
      })),
    );
    if (checked.get(row.application_id).status !== 'conflict') {
      throw new ApiError(409, 'NOT_IN_CONFLICT', `${row.application_id} is not in conflict. Use Edit to change it.`);
    }

    const free = findFreeTime({
      applicantId: row.applicant_id,
      positionId: row.position_id,
      slots,
      others: rows
        .filter((r) => r.application_id !== row.application_id && r.start_time !== null)
        .map((r) => ({ applicantId: r.applicant_id, start: r.start_time, end: r.end_time, interviewerId: r.interviewer_id, roomId: r.room_id })),
      interviewers: setup.interviewers,
      roomIds: setup.roomIds,
      windowStart: head.window_start,
      windowEnd: head.window_end,
      duration: head.duration,
    });
    if (!free) throw new ApiError(409, 'NO_FREE_SLOT', 'Nothing valid is free. Widen the window or the interview setup.');

    await moveRow(db, row.application_id, free);
    await markChanged(db, campaign.id);
    return readSchedule(db);
  });
  res.json({ schedule });
});

// Save Changes: stores the draft; it is still a draft.
scheduleRouter.post('/save', authenticate, requireRole('executive'), async (req, res) => {
  const schedule = await withTransaction(async (db) => {
    const campaign = await campaignRow(db, { lock: true });
    const head = await scheduleHeader(db, campaign.id, { lock: true });
    if (head.status === 'confirmed') throw scheduleConfirmed();
    if (head.status !== 'draft') throw noDraft();
    await db.query('UPDATE schedules SET saved_at = now(), has_unsaved_changes = FALSE WHERE campaign_id = $1', [campaign.id]);
    return readSchedule(db);
  });
  res.json({ schedule });
});

/** R7: what stops the confirmation, one message per key (`campaign`, or an application id). */
async function notReady(db, campaign, schedule) {
  const blocks = {};
  if (campaign.phase === 'open') blocks.campaign = 'Applications are still open. Close them first.';

  const { rows: submitted } = await db.query("SELECT id FROM applications WHERE status = 'submitted' ORDER BY id");
  for (const a of submitted) blocks[a.id] = 'Submitted: the application has not been reviewed yet.';

  const { rows: shortlisted } = await db.query("SELECT id FROM applications WHERE status = 'shortlisted' ORDER BY id");
  const inDraft = new Set(schedule.rows.map((r) => r.applicationId));
  for (const a of shortlisted) {
    if (!inDraft.has(a.id)) blocks[a.id] = 'Unassigned: the application is not in the draft. Generate the draft again.';
  }
  const stillShortlisted = new Set(shortlisted.map((a) => a.id));
  for (const row of schedule.rows) {
    if (!stillShortlisted.has(row.applicationId)) blocks[row.applicationId] = 'Not shortlisted: the application changed after the draft was made. Generate the draft again.';
    else if (row.status === 'conflict') blocks[row.applicationId] = `Conflict: ${row.reason}`;
    else if (row.status === 'unassigned') blocks[row.applicationId] = `Unassigned: ${row.reason}`;
  }
  return blocks;
}

// R7 — Approve & Confirm Schedule. Only when applications are closed, none is still
// submitted, the draft exists and every row is proposed. After it the campaign, the
// applications and the schedule are read-only (campaign.phase = 'confirmed' is what
// the other routes check).
scheduleRouter.post('/confirm', authenticate, requireRole('executive'), async (req, res) => {
  const schedule = await withTransaction(async (db) => {
    const campaign = await campaignRow(db, { lock: true });
    const head = await scheduleHeader(db, campaign.id, { lock: true });
    if (head.status === 'confirmed') throw scheduleConfirmed();
    if (head.status !== 'draft') throw noDraft();

    const blocks = await notReady(db, campaign, await readSchedule(db));
    if (Object.keys(blocks).length) throw new ApiError(409, 'SCHEDULE_NOT_READY', 'The schedule cannot be confirmed yet.', blocks);

    await db.query(
      `UPDATE schedules
          SET status = 'confirmed', confirmed_at = now(), saved_at = coalesce(saved_at, now()), has_unsaved_changes = FALSE
        WHERE campaign_id = $1`,
      [campaign.id],
    );
    await db.query("UPDATE campaigns SET phase = 'confirmed' WHERE id = $1", [campaign.id]);

    // Each applicant is told the date, time and room of every interview (08-notifications.md).
    const confirmed = await readSchedule(db);
    for (const row of confirmed.rows) {
      await notify(db, {
        userId: row.applicant.id,
        applicationId: row.applicationId,
        kind: 'interview',
        message: `Your interview for ${row.position.title} (${row.applicationId}) is on ${confirmed.parameters.date} at ${row.start}–${row.end}, ${row.room.name}.`,
      });
    }
    return confirmed;
  });
  res.json({ schedule });
});
