// Interview setup and rooms (docs/api/02-setup.md), Executive only:
//   GET /api/rooms             the club's rooms
//   GET /api/interview-setup   the campaign's setup
//   PUT /api/interview-setup   replaces it; 409 CAMPAIGN_LOCKED once the schedule is confirmed (R7)
//
// Checks in the contract's order: token (401), role (403), the campaign locked (409), the body (400).

import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { campaignLocked, campaignRow } from '../campaign-data.js';
import { pool, withTransaction } from '../db.js';
import { validationError } from '../errors.js';
import { checkSetup } from '../setup-check.js';
import { bodyOf } from '../validate.js';

export const roomsRouter = express.Router();
export const setupRouter = express.Router();

roomsRouter.get('/', authenticate, requireRole('executive'), async (req, res) => {
  const { rows } = await pool.query('SELECT id, name FROM rooms ORDER BY sort_order, id');
  res.json({ items: rows });
});

/** The setup as the contract writes it; every interviewer account is listed. */
async function readSetup(db) {
  const c = await campaignRow(db);
  const duration = await db.query('SELECT slot_duration FROM interview_setup WHERE campaign_id = $1', [c.id]);
  const rooms = await db.query('SELECT room_id FROM setup_rooms WHERE campaign_id = $1 ORDER BY sort_order, room_id', [c.id]);
  const people = await db.query("SELECT id, name FROM users WHERE role = 'interviewer' ORDER BY id");
  const positions = await db.query('SELECT interviewer_id, position_id FROM interviewer_positions ORDER BY position_id');
  const times = await db.query('SELECT interviewer_id, start_time, end_time FROM interviewer_availability ORDER BY interviewer_id, sort_order, start_time');
  return {
    interviewDate: c.interview_date,
    slotDuration: duration.rows[0].slot_duration,
    roomIds: rooms.rows.map((r) => r.room_id),
    interviewers: people.rows.map((p) => ({
      id: p.id,
      name: p.name,
      positionIds: positions.rows.filter((x) => x.interviewer_id === p.id).map((x) => x.position_id),
      availability: times.rows.filter((t) => t.interviewer_id === p.id).map((t) => ({ start: t.start_time, end: t.end_time })),
    })),
    locked: c.phase === 'confirmed',
  };
}

setupRouter.get('/', authenticate, requireRole('executive'), async (req, res) => {
  res.json({ setup: await readSetup(pool) });
});

setupRouter.put('/', authenticate, requireRole('executive'), async (req, res) => {
  const setup = await withTransaction(async (db) => {
    const c = await campaignRow(db, { lock: true });
    if (c.phase === 'confirmed') throw campaignLocked();

    const body = bodyOf(req);
    const known = {
      roomIds: (await db.query('SELECT id FROM rooms')).rows.map((r) => r.id),
      interviewerIds: (await db.query("SELECT id FROM users WHERE role = 'interviewer'")).rows.map((r) => r.id),
      positionIds: (
        await db.query('SELECT p.id FROM positions p JOIN departments d ON d.id = p.department_id WHERE d.campaign_id = $1', [c.id])
      ).rows.map((r) => r.id),
    };
    const details = checkSetup(body, known);
    if (Object.keys(details).length) throw validationError(details);

    await db.query('UPDATE interview_setup SET slot_duration = $1 WHERE campaign_id = $2', [body.slotDuration, c.id]);
    await db.query('DELETE FROM setup_rooms WHERE campaign_id = $1', [c.id]);
    for (const [i, roomId] of body.roomIds.entries()) {
      await db.query('INSERT INTO setup_rooms (campaign_id, room_id, sort_order) VALUES ($1, $2, $3)', [c.id, roomId, i]);
    }
    // Interviewers left out of the list keep no positions and no availability.
    await db.query('DELETE FROM interviewer_positions');
    await db.query('DELETE FROM interviewer_availability');
    for (const iv of body.interviewers) {
      for (const positionId of iv.positionIds) {
        await db.query('INSERT INTO interviewer_positions (interviewer_id, position_id) VALUES ($1, $2)', [iv.id, positionId]);
      }
      for (const [j, r] of iv.availability.entries()) {
        await db.query(
          'INSERT INTO interviewer_availability (interviewer_id, start_time, end_time, sort_order) VALUES ($1, $2, $3, $4)',
          [iv.id, r.start, r.end, j],
        );
      }
    }
    return readSetup(db);
  });
  res.json({ setup });
});
