// Applications (docs/api/03-applications.md):
//   GET  /api/applications       executive: all; applicant: their own only
//   POST /api/applications       applicant: apply with the form and a CV (R2, S5)
//   GET  /api/applications/:id   executive; the applicant who owns it
//   GET  /api/applications/:id/cv   executive; the owner; the interviewer assigned in the confirmed schedule (S5)
//   PATCH /api/applications/:id/status   executive: shortlist or reject (R4)
//   PUT   /api/applications/:id/note     executive: the internal note (R4)
//
// S4: an applicant only ever reads their own applications (the WHERE clause, not
// a filter after the query), and `note`, the Executive's internal screening note,
// is only selected when the caller is the Executive.

import fs from 'node:fs';
import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { acceptsApplications, campaignLocked, campaignRow, campaignSlots } from '../campaign-data.js';
import { pool, withTransaction } from '../db.js';
import { ApiError, forbidden, validationError } from '../errors.js';
import { toMoment } from '../format.js';
import { notify } from '../notifications.js';
import { cvDisplayName, cvPath, cvProblem, isPdf, readApplicationForm, removeCv, storeCv } from '../uploads.js';
import { isApplicationId, isEmail } from '../validate.js';

export const applicationsRouter = express.Router();

// One row per application with what the summary needs. The interview shows only
// once the schedule is confirmed and the row has a time.
// `extra` adds the detail's columns; it is always one of the constants below, never input.
const selectApplications = (extra = '') => `
  SELECT ${extra} a.id, a.applicant_id, a.full_name, a.student_id, a.email,
         a.position_id, p.title AS position_title, d.name AS department_name,
         a.submitted_at, a.status, a.result_decision, a.result_published_at,
         s.interview_date, r.start_time, r.end_time, rm.name AS room_name
    FROM applications a
    JOIN positions p ON p.id = a.position_id
    JOIN departments d ON d.id = p.department_id
    LEFT JOIN schedules s ON s.campaign_id = d.campaign_id AND s.status = 'confirmed'
    LEFT JOIN schedule_rows r ON r.application_id = a.id AND s.campaign_id IS NOT NULL AND r.start_time IS NOT NULL
    LEFT JOIN rooms rm ON rm.id = r.room_id`;

const DETAIL_COLUMNS = 'a.phone, a.faculty, a.statement, a.cv_file_name, a.cv_size,';
// The note is not even read from the database for anyone but the Executive.
const DETAIL_COLUMNS_EXECUTIVE = `${DETAIL_COLUMNS} a.note,`;

function summary(row, user) {
  // An applicant sees a result once it is published; the Executive also sees a recorded decision.
  const showResult = row.result_decision !== null && (user.role === 'executive' || row.result_published_at !== null);
  return {
    id: row.id,
    applicant: { id: row.applicant_id, name: row.full_name, studentId: row.student_id, email: row.email },
    position: { id: row.position_id, title: row.position_title, department: row.department_name },
    submittedAt: toMoment(row.submitted_at),
    status: row.status,
    interview: row.start_time ? { date: row.interview_date, start: row.start_time, end: row.end_time, room: row.room_name } : null,
    result: showResult ? { decision: row.result_decision, publishedAt: toMoment(row.result_published_at) } : null,
  };
}

applicationsRouter.get('/', authenticate, requireRole('executive', 'applicant'), async (req, res) => {
  const user = req.user;
  const { rows } =
    user.role === 'executive'
      ? await pool.query(`${selectApplications()} ORDER BY a.id`)
      : await pool.query(`${selectApplications()} WHERE a.applicant_id = $1 ORDER BY a.id`, [user.id]);
  res.json({ items: rows.map((row) => summary(row, user)) });
});

const applicationNotFound = (id) => new ApiError(404, 'NOT_FOUND', `There is no application ${id}.`);

/**
 * One application's detail as `user` may see it: { ownerId, application }, or
 * null when there is no such application. The caller checks ownership with
 * ownerId; the note is only read for the Executive.
 */
async function applicationDetail(db, id, user) {
  if (!isApplicationId(id)) return null;
  const isExecutive = user.role === 'executive';
  const { rows } = await db.query(
    `${selectApplications(isExecutive ? DETAIL_COLUMNS_EXECUTIVE : DETAIL_COLUMNS)} WHERE a.id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;

  const availability = await db.query(
    `SELECT sl.id, sl.start_time, sl.end_time
       FROM application_availability aa JOIN slots sl ON sl.id = aa.slot_id
      WHERE aa.application_id = $1
      ORDER BY sl.start_time`,
    [id],
  );

  const application = {
    ...summary(row, user),
    phone: row.phone,
    faculty: row.faculty,
    statement: row.statement,
    availability: availability.rows.map((s) => ({ id: s.id, start: s.start_time, end: s.end_time })),
    cv: { fileName: row.cv_file_name, size: row.cv_size },
  };
  if (isExecutive) application.note = row.note;
  return { ownerId: row.applicant_id, application };
}

applicationsRouter.get('/:id', authenticate, requireRole('executive', 'applicant'), async (req, res) => {
  const user = req.user;
  const { id } = req.params;
  const found = await applicationDetail(pool, id, user);
  // As the contract says: 404 when there is no such application, 403 when it is
  // another applicant's.
  if (!found) throw applicationNotFound(id);
  if (user.role !== 'executive' && found.ownerId !== user.id) throw forbidden();
  res.json({ application: found.application });
});

// ---------------------------------------------------------------- apply (R2)

const campaignClosed = () => new ApiError(409, 'CAMPAIGN_CLOSED', 'Applications for this campaign are closed.');
const duplicateApplication = (applicationId) =>
  new ApiError(409, 'DUPLICATE_APPLICATION', 'You already applied for this position.', { applicationId });

/** One text field of the form: the first value when it was sent more than once. */
const field = (body, name) => {
  const v = Array.isArray(body[name]) ? body[name][0] : body[name];
  return typeof v === 'string' ? v : '';
};
const wordCount = (s) => s.trim().split(/\s+/).filter(Boolean).length;

/**
 * R2 — every check of the form, with one message per field. Nothing is stored
 * before all of them pass. Returns the cleaned values.
 */
async function checkApplicationForm(db, body, file, uploadError) {
  const details = {};
  const f = (name) => field(body, name).trim();

  const positionId = f('positionId');
  const { rows: positions } = await db.query(
    `SELECT p.id FROM positions p JOIN departments d ON d.id = p.department_id
       JOIN campaigns c ON c.id = d.campaign_id
      WHERE p.id = $1`,
    [positionId],
  );
  if (!positions.length) details.positionId = 'Choose a position of this campaign.';
  if (f('fullName').length < 2 || f('fullName').length > 100) details.fullName = 'Enter your full name.';
  if (!/^\d{8}$/.test(f('studentId'))) details.studentId = 'Enter your 8-digit student ID.';
  if (!isEmail(f('email'))) details.email = 'Enter an e-mail address.';
  if (!/^0\d{9}$/.test(f('phone'))) details.phone = 'Enter a 10-digit phone number starting with 0.';
  if (f('faculty').length < 2 || f('faculty').length > 100) details.faculty = 'Enter your faculty or major.';

  const statement = f('statement');
  const words = wordCount(statement);
  if (words === 0) details.statement = 'Write your motivation statement.';
  else if (words > 300) details.statement = `Keep the statement to 300 words or fewer (it has ${words}).`;

  // Availability: only the club's slots, each once.
  const sent = [body.availability ?? []].flat().filter((v) => typeof v === 'string');
  const availability = [...new Set(sent.flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean))];
  const slotIds = new Set((await campaignSlots(db)).map((s) => s.id));
  if (availability.length === 0) details.availability = 'Choose at least one time you are available.';
  else if (availability.some((id) => !slotIds.has(id))) details.availability = "Choose times from the club's slots.";

  if (uploadError) details[uploadError.field] = uploadError.message;
  else {
    const problem = cvProblem(file);
    if (problem) details.cv = problem;
  }

  if (Object.keys(details).length) throw validationError(details);
  return {
    positionId,
    fullName: f('fullName'),
    studentId: f('studentId'),
    email: f('email'),
    phone: f('phone'),
    faculty: f('faculty'),
    statement,
    availability,
  };
}

applicationsRouter.post('/', authenticate, requireRole('applicant'), readApplicationForm, async (req, res) => {
  const user = req.user;
  const body = req.body && typeof req.body === 'object' ? req.body : {};

  // The contract's order: 409 CAMPAIGN_CLOSED, then 400 for the form.
  if (!acceptsApplications(await campaignRow())) throw campaignClosed();
  const form = await checkApplicationForm(pool, body, req.file, req.uploadError);

  let storedName = null;
  try {
    const application = await withTransaction(async (db) => {
      // One new application at a time: the next id is max + 1 (A09 after the seed).
      await db.query('SELECT pg_advisory_xact_lock(4210001)');
      if (!acceptsApplications(await campaignRow(db))) throw campaignClosed();

      // R3 — one application per applicant and position. Checked after the form
      // (the contract's order) and under the lock, so two requests at once
      // cannot both pass; the UNIQUE constraint backs it up.
      const existing = await db.query('SELECT id FROM applications WHERE applicant_id = $1 AND position_id = $2', [
        user.id,
        form.positionId,
      ]);
      if (existing.rows.length) throw duplicateApplication(existing.rows[0].id);

      const { rows } = await db.query(
        "SELECT 'A' || lpad((coalesce(max(substring(id FROM 2)::int), 0) + 1)::text, 2, '0') AS id FROM applications",
      );
      const id = rows[0].id;
      storedName = storeCv(req.file.buffer);
      await db.query(
        `INSERT INTO applications
           (id, applicant_id, position_id, full_name, student_id, email, phone, faculty, statement,
            cv_file_name, cv_size, cv_stored_name, note, status, submitted_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, '', 'submitted', now())`,
        [
          id, user.id, form.positionId, form.fullName, form.studentId, form.email, form.phone, form.faculty,
          form.statement, cvDisplayName(req.file.originalname), req.file.buffer.length, storedName,
        ],
      );
      for (const slotId of form.availability) {
        await db.query('INSERT INTO application_availability (application_id, slot_id) VALUES ($1, $2)', [id, slotId]);
      }
      return (await applicationDetail(db, id, user)).application;
    });
    res.status(201).json({ application });
  } catch (err) {
    // The database refused it: the file written for it does not stay.
    if (storedName) removeCv(storedName);
    throw err;
  }
});

// ---------------------------------------------------------------- decisions (R4)

/**
 * R4 — a decision or a note changes one application: every UPDATE has
 * WHERE id = $1 with that one id, never the applicant or the position.
 * Order: 401, 403 (executive only), 404, 409 CAMPAIGN_LOCKED once the schedule
 * is confirmed, then 400 for the body.
 */
async function changeOne(req, res, check, update) {
  const { id } = req.params;
  const answer = await withTransaction(async (db) => {
    const exists = isApplicationId(id) && (await db.query('SELECT id FROM applications WHERE id = $1 FOR UPDATE', [id])).rows.length;
    if (!exists) throw applicationNotFound(id);
    if ((await campaignRow(db)).phase === 'confirmed') throw campaignLocked();
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const problems = check(body);
    if (problems) throw validationError(problems);
    await update(db, id, body);
    return (await applicationDetail(db, id, req.user)).application;
  });
  res.json({ application: answer });
}

applicationsRouter.patch('/:id/status', authenticate, requireRole('executive'), (req, res) =>
  changeOne(
    req,
    res,
    (b) => (['shortlisted', 'rejected'].includes(b.status) ? null : { status: 'Choose shortlisted or rejected.' }),
    async (db, id, b) => {
      await db.query('UPDATE applications SET status = $1 WHERE id = $2', [b.status, id]);
      // A draft schedule no longer matches the shortlist (docs/api/05-schedule.md).
      await db.query("UPDATE schedules SET has_unsaved_changes = TRUE WHERE status = 'draft'");
    },
  ),
);

applicationsRouter.put('/:id/note', authenticate, requireRole('executive'), (req, res) =>
  changeOne(
    req,
    res,
    (b) => (typeof b.note === 'string' && b.note.length <= 1000 ? null : { note: 'The note must be text of at most 1000 characters.' }),
    (db, id, b) => db.query('UPDATE applications SET note = $1 WHERE id = $2', [b.note, id]),
  ),
);

// ---------------------------------------------------------------- the CV file (S5)

/** True when `interviewerId` holds the interview of this application in the confirmed schedule. */
async function assignedInConfirmedSchedule(applicationId, interviewerId) {
  const { rows } = await pool.query(
    `SELECT 1
       FROM schedule_rows r
       JOIN applications a ON a.id = r.application_id
       JOIN positions p ON p.id = a.position_id
       JOIN departments d ON d.id = p.department_id
       JOIN schedules s ON s.campaign_id = d.campaign_id AND s.status = 'confirmed'
      WHERE r.application_id = $1 AND r.interviewer_id = $2 AND r.start_time IS NOT NULL`,
    [applicationId, interviewerId],
  );
  return rows.length > 0;
}

applicationsRouter.get('/:id/cv', authenticate, requireRole('executive', 'applicant', 'interviewer'), async (req, res) => {
  const user = req.user;
  const { id } = req.params;
  const { rows } = isApplicationId(id)
    ? await pool.query('SELECT applicant_id, cv_file_name, cv_stored_name FROM applications WHERE id = $1', [id])
    : { rows: [] };
  const row = rows[0];
  if (!row) throw applicationNotFound(id);
  if (user.role === 'applicant' && row.applicant_id !== user.id) throw forbidden();
  if (user.role === 'interviewer' && !(await assignedInConfirmedSchedule(id, user.id))) throw forbidden();

  let bytes;
  try {
    bytes = fs.readFileSync(cvPath(row.cv_stored_name));
  } catch {
    throw new ApiError(404, 'NOT_FOUND', `The CV of application ${id} is missing.`);
  }
  // Only a PDF ever leaves as a PDF; the browser must not guess another type.
  if (!isPdf(bytes)) throw new ApiError(404, 'NOT_FOUND', `The CV of application ${id} is missing.`);
  res.set({
    'Content-Type': 'application/pdf',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename="cv.pdf"; filename*=UTF-8''${encodeURIComponent(row.cv_file_name)}`,
    'Cache-Control': 'private, no-store',
  });
  res.send(bytes);
});

// ---------------------------------------------------------------- results (R8)

/**
 * The application row, locked, with its position title; 404 when there is none.
 * Order of the checks for a result: 401, 403 (executive only), 404, 409, then 400.
 */
async function lockedForResult(db, id) {
  const { rows } = isApplicationId(id)
    ? await db.query(
        `SELECT a.id, a.applicant_id, a.result_decision, a.result_published_at, p.title AS position_title
           FROM applications a JOIN positions p ON p.id = a.position_id
          WHERE a.id = $1 FOR UPDATE OF a`,
        [id],
      )
    : { rows: [] };
  if (!rows.length) throw applicationNotFound(id);
  return rows[0];
}

const resultPublished = (id) => new ApiError(409, 'RESULT_PUBLISHED', `The result of ${id} is published and cannot change.`);

// R8 — records (or changes) the decision; the applicant does not see it yet. Only
// an application with an interview in the confirmed schedule has a result.
applicationsRouter.put('/:id/result', authenticate, requireRole('executive'), async (req, res) => {
  const { id } = req.params;
  const application = await withTransaction(async (db) => {
    const row = await lockedForResult(db, id);

    const { rows: schedule } = await db.query('SELECT status FROM schedules ORDER BY campaign_id LIMIT 1');
    if (schedule[0]?.status !== 'confirmed') {
      throw new ApiError(409, 'SCHEDULE_NOT_CONFIRMED', 'The schedule is not confirmed yet.');
    }
    const interview = await db.query('SELECT 1 FROM schedule_rows WHERE application_id = $1 AND start_time IS NOT NULL', [id]);
    if (!interview.rows.length) throw new ApiError(409, 'NOT_SCHEDULED', `${id} has no interview in the confirmed schedule.`);
    if (row.result_published_at !== null) throw resultPublished(id);

    const decision = req.body?.decision;
    if (!['pass', 'fail'].includes(decision)) throw validationError({ decision: 'Choose pass or fail.' });
    await db.query('UPDATE applications SET result_decision = $1 WHERE id = $2', [decision, id]);
    return (await applicationDetail(db, id, req.user)).application;
  });
  res.json({ application });
});

// R8 — publishes the recorded decision: the applicant sees it on that application
// and gets an in-app notification.
applicationsRouter.post('/:id/result/publish', authenticate, requireRole('executive'), async (req, res) => {
  const { id } = req.params;
  const application = await withTransaction(async (db) => {
    const row = await lockedForResult(db, id);
    if (row.result_decision === null) throw new ApiError(409, 'NO_DECISION', `Record Pass or Fail for ${id} before publishing.`);
    if (row.result_published_at !== null) throw resultPublished(id);

    await db.query('UPDATE applications SET result_published_at = now() WHERE id = $1', [id]);
    await notify(db, {
      userId: row.applicant_id,
      applicationId: id,
      kind: 'result',
      message: `The result of your application for ${row.position_title} (${id}) is published: ${row.result_decision === 'pass' ? 'passed' : 'not selected'}.`,
    });
    return (await applicationDetail(db, id, req.user)).application;
  });
  res.json({ application });
});
