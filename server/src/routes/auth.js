// POST /api/auth/login (docs/api/01-auth.md). Signing out has no endpoint.

import bcrypt from 'bcryptjs';
import express from 'express';
import { signToken } from '../auth.js';
import { pool } from '../db.js';
import { ApiError, validationError } from '../errors.js';
import { bodyOf, isEmail, isText } from '../validate.js';

export const authRouter = express.Router();

// Compared against when the e-mail has no account, so a wrong e-mail takes as
// long as a wrong password and the answer time does not tell which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);

authRouter.post('/login', async (req, res) => {
  const { email, password } = bodyOf(req);
  const details = {};
  if (!isEmail(email)) details.email = 'Enter an e-mail address.';
  if (!isText(password, { min: 1, max: 100, trim: false })) details.password = 'Enter your password.';
  if (Object.keys(details).length) throw validationError(details);

  const { rows } = await pool.query('SELECT id, name, role, password_hash FROM users WHERE email = $1', [email.trim().toLowerCase()]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'The e-mail or the password is wrong.');

  res.json({ token: signToken(user), user: { id: user.id, name: user.name, role: user.role } });
});
