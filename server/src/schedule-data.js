// Data access for the one interview schedule (docs/api/05-schedule.md): the
// schedule row (status, parameters, saved/confirmed times) and one schedule_rows
// row per shortlisted application. The status of a row is never stored: it is
// worked out from the times by checkRows (src/schedule-rules.js) at every read.

import { pool } from './db.js';
import { ApiError } from './errors.js';
import { toMoment } from './format.js';
import { checkRows } from './schedule-rules.js';

export const scheduleConfirmed = () =>
  new ApiError(409, 'SCHEDULE_CONFIRMED', 'The schedule is confirmed and can no longer change.');
export const rowNotFound = () => new ApiError(404, 'NOT_FOUND', 'There is no row for this application.');
export const noDraft = () => new ApiError(409, 'NO_DRAFT', 'There is no draft schedule. Generate one first.');

/** The campaign's schedule row; `lock` takes a row lock inside a transaction. */
export async function scheduleHeader(db, campaignId, { lock = false } = {}) {
  const { rows } = await db.query(`SELECT * FROM schedules WHERE campaign_id = $1${lock ? ' FOR UPDATE' : ''}`, [campaignId]);
  if (!rows.length) throw new ApiError(404, 'NOT_FOUND', 'There is no schedule.');
  return rows[0];
}

/** What the planner needs from the interview setup: the rooms and the interviewers. */
export async function interviewSetup(db, campaignId) {
  const rooms = await db.query('SELECT room_id FROM setup_rooms WHERE campaign_id = $1 ORDER BY sort_order, room_id', [campaignId]);
  const interviewers = await db.query(
    `SELECT DISTINCT ip.interviewer_id AS id, u.name
       FROM interviewer_positions ip JOIN users u ON u.id = ip.interviewer_id ORDER BY 1`,
  );
  const allRooms = await db.query('SELECT id, name FROM rooms ORDER BY sort_order, id');
  const positions = await db.query('SELECT interviewer_id, position_id FROM interviewer_positions');
  const times = await db.query('SELECT interviewer_id, start_time, end_time FROM interviewer_availability ORDER BY interviewer_id, sort_order');
  return {
    roomIds: rooms.rows.map((r) => r.room_id),
    rooms: allRooms.rows,
    interviewers: interviewers.rows.map((iv) => ({
      id: iv.id,
      name: iv.name,
      positionIds: positions.rows.filter((p) => p.interviewer_id === iv.id).map((p) => p.position_id),
      availability: times.rows.filter((t) => t.interviewer_id === iv.id).map((t) => ({ start: t.start_time, end: t.end_time })),
    })),
  };
}

/** The shortlisted applications with the slots each applicant chose, in id order. */
export async function shortlistedApplications(db) {
  const apps = await db.query(
    `SELECT a.id, a.position_id, p.title
       FROM applications a JOIN positions p ON p.id = a.position_id
      WHERE a.status = 'shortlisted'
      ORDER BY a.id`,
  );
  const slots = await db.query(
    `SELECT v.application_id, s.start_time, s.end_time
       FROM application_availability v JOIN slots s ON s.id = v.slot_id
      ORDER BY v.application_id, s.start_time`,
  );
  return apps.rows.map((a) => ({
    id: a.id,
    positionId: a.position_id,
    positionTitle: a.title,
    slots: slots.rows.filter((s) => s.application_id === a.id).map((s) => ({ start: s.start_time, end: s.end_time })),
  }));
}

/** The rows of the draft with the names the contract shows, in application order. */
export async function loadRows(db) {
  const { rows } = await db.query(
    `SELECT r.application_id, r.start_time, r.end_time, r.interviewer_id, r.room_id, r.unassigned_reason,
            a.applicant_id, u.name AS applicant_name, a.position_id, p.title AS position_title,
            iv.name AS interviewer_name, rm.name AS room_name
       FROM schedule_rows r
       JOIN applications a ON a.id = r.application_id
       JOIN users u ON u.id = a.applicant_id
       JOIN positions p ON p.id = a.position_id
       LEFT JOIN users iv ON iv.id = r.interviewer_id
       LEFT JOIN rooms rm ON rm.id = r.room_id
      ORDER BY r.application_id`,
  );
  return rows;
}

/** The schedule as the contract writes it (the `schedule` object of docs/api/05-schedule.md). */
export async function readSchedule(db = pool) {
  const { rows: campaigns } = await db.query('SELECT id FROM campaigns ORDER BY id LIMIT 1');
  const head = await scheduleHeader(db, campaigns[0].id);
  const rows = await loadRows(db);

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

  return {
    status: head.status,
    parameters:
      head.status === 'none'
        ? null
        : { date: head.interview_date, windowStart: head.window_start, windowEnd: head.window_end, duration: head.duration },
    rows: rows.map((r) => ({
      applicationId: r.application_id,
      applicant: { id: r.applicant_id, name: r.applicant_name },
      position: { id: r.position_id, title: r.position_title },
      start: r.start_time,
      end: r.end_time,
      interviewer: r.interviewer_id ? { id: r.interviewer_id, name: r.interviewer_name } : null,
      room: r.room_id ? { id: r.room_id, name: r.room_name } : null,
      ...checked.get(r.application_id),
    })),
    savedAt: toMoment(head.saved_at),
    confirmedAt: toMoment(head.confirmed_at),
    hasUnsavedChanges: head.has_unsaved_changes,
  };
}
