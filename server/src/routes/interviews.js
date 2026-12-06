// Interviews and assessments (docs/api/06-interviews.md).
//   GET  /api/interviews                          executive: all; interviewer: their own
//   GET  /api/interviews/:applicationId           executive; the assigned interviewer
//   POST /api/interviews/:applicationId/assessment  R8: the assigned interviewer, once
//
// An interview exists once the schedule is confirmed (a row with a time in the
// confirmed schedule); its id is the application id. The internal screening note is
// never selected here. An interviewer never sees the result.
// Checks in the contract's order: token (401), role (403), the interview exists (404),
// who it belongs to (403), the state (409), then the body (400).

import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { pool, withTransaction } from '../db.js';
import { ApiError, forbidden, validationError } from '../errors.js';
import { toMoment } from '../format.js';
import { bodyOf, isApplicationId } from '../validate.js';

export const interviewsRouter = express.Router();

const SELECT = `
  SELECT r.application_id, a.applicant_id, u.name AS applicant_name, a.position_id, p.title AS position_title,
         s.interview_date, r.start_time, r.end_time, r.room_id, rm.name AS room_name,
         r.interviewer_id, iv.name AS interviewer_name,
         a.result_decision, a.result_published_at,
         a.student_id, a.email, a.phone, a.faculty, a.statement, a.cv_file_name, a.cv_size,
         asm.score, asm.recommendation, asm.comments, asm.submitted_at
    FROM schedule_rows r
    JOIN schedules s ON s.status = 'confirmed'
    JOIN applications a ON a.id = r.application_id
    JOIN users u ON u.id = a.applicant_id
    JOIN positions p ON p.id = a.position_id
    JOIN rooms rm ON rm.id = r.room_id
    JOIN users iv ON iv.id = r.interviewer_id
    LEFT JOIN assessments asm ON asm.application_id = r.application_id
   WHERE r.start_time IS NOT NULL`;

const noInterview = (id) => new ApiError(404, 'NOT_FOUND', `There is no interview for ${id}.`);

function interview(row, user) {
  return {
    applicationId: row.application_id,
    applicant: { id: row.applicant_id, name: row.applicant_name },
    position: { id: row.position_id, title: row.position_title },
    date: row.interview_date,
    start: row.start_time,
    end: row.end_time,
    room: { id: row.room_id, name: row.room_name },
    interviewer: { id: row.interviewer_id, name: row.interviewer_name },
    assessment:
      row.score === null
        ? null
        : { score: row.score, recommendation: row.recommendation, comments: row.comments, submittedAt: toMoment(row.submitted_at) },
    // The Executive sees the decision once it is recorded; an interviewer never does.
    result:
      user.role === 'executive' && row.result_decision !== null
        ? { decision: row.result_decision, publishedAt: toMoment(row.result_published_at) }
        : null,
  };
}

interviewsRouter.get('/', authenticate, requireRole('executive', 'interviewer'), async (req, res) => {
  const user = req.user;
  const { rows } =
    user.role === 'executive'
      ? await pool.query(`${SELECT} ORDER BY r.start_time, r.application_id`)
      : await pool.query(`${SELECT} AND r.interviewer_id = $1 ORDER BY r.start_time, r.application_id`, [user.id]);
  res.json({ items: rows.map((row) => interview(row, user)) });
});

/** The interview of an application, or 404 / 403 for an interviewer who does not hold it. */
async function findInterview(db, id, user, { lock = false } = {}) {
  const { rows } = isApplicationId(id)
    ? await db.query(`${SELECT} AND r.application_id = $1${lock ? ' FOR UPDATE OF r' : ''}`, [id])
    : { rows: [] };
  if (!rows.length) throw noInterview(id);
  if (user.role === 'interviewer' && rows[0].interviewer_id !== user.id) throw forbidden();
  return rows[0];
}

interviewsRouter.get('/:applicationId', authenticate, requireRole('executive', 'interviewer'), async (req, res) => {
  const row = await findInterview(pool, req.params.applicationId, req.user);
  res.json({
    interview: {
      ...interview(row, req.user),
      application: {
        studentId: row.student_id,
        email: row.email,
        phone: row.phone,
        faculty: row.faculty,
        statement: row.statement,
        cv: { fileName: row.cv_file_name, size: row.cv_size },
      },
    },
  });
});

function assessmentProblems(body) {
  const details = {};
  if (!Number.isInteger(body.score) || body.score < 1 || body.score > 5) details.score = 'Give a score from 1 to 5.';
  if (!['pass', 'fail'].includes(body.recommendation)) details.recommendation = 'Choose pass or fail.';
  if (typeof body.comments !== 'string' || body.comments.trim().length < 1 || body.comments.length > 1000) {
    details.comments = 'Write your comments (at most 1000 characters).';
  }
  return details;
}

// R8 — one assessment per interview, by the interviewer it is assigned to. It
// cannot be replaced: a second one answers 409 ALREADY_ASSESSED and changes nothing.
interviewsRouter.post('/:applicationId/assessment', authenticate, requireRole('interviewer'), async (req, res) => {
  const assessment = await withTransaction(async (db) => {
    const row = await findInterview(db, req.params.applicationId, req.user, { lock: true });
    if (row.score !== null) throw new ApiError(409, 'ALREADY_ASSESSED', `${row.application_id} already has an assessment.`);

    const body = bodyOf(req);
    const details = assessmentProblems(body);
    if (Object.keys(details).length) throw validationError(details);

    const { rows } = await db.query(
      `INSERT INTO assessments (application_id, interviewer_id, score, recommendation, comments, submitted_at)
       VALUES ($1, $2, $3, $4, $5, now()) RETURNING submitted_at`,
      [row.application_id, req.user.id, body.score, body.recommendation, body.comments.trim()],
    );
    return {
      applicationId: row.application_id,
      interviewer: { id: req.user.id, name: req.user.name },
      score: body.score,
      recommendation: body.recommendation,
      comments: body.comments.trim(),
      submittedAt: toMoment(rows[0].submitted_at),
    };
  });
  res.status(201).json({ assessment });
});
