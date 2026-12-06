// In-app notifications for applicants (docs/api/08-notifications.md).
//   GET  /api/notifications            their own, newest first
//   POST /api/notifications/:id/read   marks one read; 403 for someone else's, 404 for none
//
// The WHERE clause names the signed-in applicant: another applicant's
// notification is never read into memory to be filtered afterwards.

import express from 'express';
import { authenticate, requireRole } from '../auth.js';
import { pool } from '../db.js';
import { ApiError, forbidden } from '../errors.js';
import { toMoment } from '../format.js';

export const notificationsRouter = express.Router();

const present = (n) => ({
  id: `n-${n.id}`,
  applicationId: n.application_id,
  kind: n.kind,
  message: n.message,
  createdAt: toMoment(n.created_at),
  read: n.read,
});

notificationsRouter.get('/', authenticate, requireRole('applicant'), async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, application_id, kind, message, created_at, read FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC',
    [req.user.id],
  );
  res.json({ items: rows.map(present) });
});

notificationsRouter.post('/:id/read', authenticate, requireRole('applicant'), async (req, res) => {
  const match = /^n-([1-9]\d{0,8})$/.exec(req.params.id);
  const { rows } = match
    ? await pool.query('SELECT id, user_id FROM notifications WHERE id = $1', [Number(match[1])])
    : { rows: [] };
  if (!rows.length) throw new ApiError(404, 'NOT_FOUND', `There is no notification ${req.params.id}.`);
  if (rows[0].user_id !== req.user.id) throw forbidden();
  const updated = await pool.query(
    'UPDATE notifications SET read = TRUE WHERE id = $1 RETURNING id, application_id, kind, message, created_at, read',
    [rows[0].id],
  );
  res.json({ notification: present(updated.rows[0]) });
});
