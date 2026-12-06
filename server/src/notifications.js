// In-app notifications to applicants (docs/api/08-notifications.md). Only the API
// creates them: when the schedule is confirmed (kind 'interview') and when a
// result is published (kind 'result'). There is no e-mail.

/** Stores one notification for `userId` about an application; `db` is a client or the pool. */
export async function notify(db, { userId, applicationId, kind, message }) {
  await db.query(
    'INSERT INTO notifications (user_id, application_id, kind, message, created_at) VALUES ($1, $2, $3, $4, now())',
    [userId, applicationId, kind, message],
  );
}
