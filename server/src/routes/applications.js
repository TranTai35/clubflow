// Reading applications (docs/api/03-applications.md):
//   GET /api/applications       executive: all; applicant: their own only
//   GET /api/applications/:id   executive; the applicant who owns it
//
// S4: an applicant only ever reads their own applications (the WHERE clause, not
// a filter after the query), and `note`, the Executive's internal screening note,
// is only selected when the caller is the Executive.

import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { pool } from '../db.js';
import { ApiError, forbidden } from '../errors.js';
import { toMoment } from '../format.js';
import { isApplicationId } from '../validate.js';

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

applicationsRouter.get('/:id', authenticate, requireRole('executive', 'applicant'), async (req, res) => {
  const user = req.user;
  const { id } = req.params;
  const notFound = () => new ApiError(404, 'NOT_FOUND', `There is no application ${id}.`);
  if (!isApplicationId(id)) throw notFound();

  const isExecutive = user.role === 'executive';
  const { rows } = await pool.query(
    `${selectApplications(isExecutive ? DETAIL_COLUMNS_EXECUTIVE : DETAIL_COLUMNS)} WHERE a.id = $1`,
    [id],
  );
  const row = rows[0];
  // As the contract says: 404 when there is no such application, 403 when it is
  // another applicant's.
  if (!row) throw notFound();
  if (!isExecutive && row.applicant_id !== user.id) throw forbidden();

  const availability = await pool.query(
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
  res.json({ application });
});
