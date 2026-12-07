// Sign-in tokens (JWT) and the two middlewares every protected route uses:
//
//   router.get('/applications', authenticate, requireRole('executive', 'applicant'), handler)
//
// authenticate  → 401 UNAUTHENTICATED without a valid token; sets req.user {id, name, role}
// requireRole   → 403 FORBIDDEN when req.user's role is not one of the roles given
//
// The order of the checks follows docs/api/README.md: token (401), then role (403);
// a route checks existence (404) and ownership itself after these two.

import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { pool } from './db.js';
import { forbidden, unauthenticated } from './errors.js';

export const ROLES = Object.freeze(['executive', 'applicant', 'interviewer']);

const ALGORITHM = 'HS256';
// The rubric allows an exp at most 24 hours after sign-in. There is no sign-out
// endpoint, so a token simply runs out; twelve hours covers a marking session and the demo.
const LIFETIME = '12h';

/** A signed token for `user`; the user id is the JWT subject. */
export function signToken(user) {
  return jwt.sign({ role: user.role }, config.jwtSecret, { algorithm: ALGORITHM, subject: user.id, expiresIn: LIFETIME });
}

/** Reads `Authorization: Bearer <token>`, checks it and loads the user from the database. */
export async function authenticate(req, res, next) {
  const header = req.get('authorization') ?? '';
  // The scheme name is case-insensitive (RFC 9110); the token is three base64url parts.
  const match = /^Bearer +([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(header);
  if (!match) throw unauthenticated();

  let payload;
  try {
    // Only HS256: a token that names another algorithm (or "none") is refused.
    payload = jwt.verify(match[1], config.jwtSecret, { algorithms: [ALGORITHM] });
  } catch {
    throw unauthenticated();
  }
  if (typeof payload.sub !== 'string') throw unauthenticated();

  // The database, not the token, says who the user is and what role they have now:
  // a deleted account or a changed role takes effect on the next request.
  const { rows } = await pool.query('SELECT id, name, role FROM users WHERE id = $1', [payload.sub]);
  if (!rows.length) throw unauthenticated();
  req.user = rows[0];
  next();
}

/** Lets the request through only for the roles given; use after `authenticate`. */
export function requireRole(...roles) {
  const unknown = roles.filter((r) => !ROLES.includes(r));
  if (!roles.length || unknown.length) throw new Error(`requireRole: unknown role(s) ${unknown.join(', ') || '(none)'}`);
  return function roleGuard(req, res, next) {
    if (!req.user) throw unauthenticated();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
}
