// Client-side checks that mirror docs/api/. The API checks again; its 400
// details use the same keys, so both land on the same fields.

import { countWords } from './format.js';

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const MAX_CV_BYTES = 5 * 1024 * 1024;

const blank = (v) => typeof v !== 'string' || !v.trim();

/** docs/api/01-auth.md */
export function validateSignIn(v) {
  const e = {};
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter an e-mail address.';
  if (!v.password) e.password = 'Enter your password.';
  return e;
}

/** docs/api/03-applications.md — POST /api/applications */
export function validateApplication(v) {
  const e = {};
  if (!v.positionId) e.positionId = 'Choose a position of this campaign.';
  const name = v.fullName.trim();
  if (name.length < 2 || name.length > 100) e.fullName = 'Enter your full name.';
  if (!/^\d{8}$/.test(v.studentId.trim())) e.studentId = 'Enter your 8-digit student ID.';
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter an e-mail address.';
  if (!/^0\d{9}$/.test(v.phone.trim())) e.phone = 'Enter a 10-digit phone number starting with 0.';
  const fac = v.faculty.trim();
  if (fac.length < 2 || fac.length > 100) e.faculty = 'Enter your faculty or major.';
  const n = countWords(v.statement);
  if (n === 0) e.statement = 'Write your motivation statement.';
  else if (n > 300) e.statement = `Keep the statement to 300 words or fewer (it has ${n}).`;
  if (v.availability.length === 0) e.availability = 'Choose at least one time you are available.';
  if (!v.cv) e.cv = 'Attach your CV as a PDF.';
  else if (!(v.cv.type === 'application/pdf' || /\.pdf$/i.test(v.cv.name)))
    e.cv = 'The CV must be a PDF file.';
  else if (v.cv.size > MAX_CV_BYTES) e.cv = 'The CV must be at most 5 MB.';
  return e;
}

const TEXT_LIMITS = { name: 120, hostClub: 120, description: 2000, instructions: 2000 };

/** Quota typed in a number input → number | null | NaN (not a whole number 1–50). */
export function quotaValue(raw) {
  if (raw === '' || raw == null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : NaN;
}

/** docs/api/04-campaign.md — the limits checked on Save as Draft. */
export function validateCampaignDraft(v) {
  const e = {};
  for (const [k, max] of Object.entries(TEXT_LIMITS))
    if (v[k].length > max) e[k] = `At most ${max} characters.`;
  v.departments.forEach((d, i) => {
    if (d.name.length > 80) e[`departments[${i}].name`] = 'At most 80 characters.';
    d.positions.forEach((p, j) => {
      const at = `departments[${i}].positions[${j}]`;
      if (p.title.length > 80) e[`${at}.title`] = 'At most 80 characters.';
      if (Number.isNaN(quotaValue(p.quota))) e[`${at}.quota`] = 'Enter a quota from 1 to 50.';
      if (p.description.length > 1000) e[`${at}.description`] = 'At most 1000 characters.';
      if (p.requirements.length > 1000) e[`${at}.requirements`] = 'At most 1000 characters.';
    });
  });
  return e;
}

/** docs/api/04-campaign.md — what Publish Campaign needs. */
export function validateCampaignPublish(v) {
  const e = validateCampaignDraft(v);
  const need = {
    name: 'Enter the campaign name.',
    hostClub: 'Enter the host club.',
    description: 'Enter a description.',
    opensOn: 'Enter the opening date.',
    closesOn: 'Enter the closing date.',
    interviewDate: 'Enter the interview date.',
    instructions: 'Enter the application instructions.',
  };
  for (const [k, msg] of Object.entries(need)) if (!e[k] && blank(v[k])) e[k] = msg;
  if (!e.opensOn && !e.closesOn && v.closesOn <= v.opensOn)
    e.closesOn = 'The closing date must be after the opening date.';
  if (!e.closesOn && !e.interviewDate && v.interviewDate <= v.closesOn)
    e.interviewDate = 'The interview date must be after the closing date.';
  if (v.departments.length === 0) e.departments = 'Add at least one department.';
  v.departments.forEach((d, i) => {
    const at = `departments[${i}]`;
    if (!e[`${at}.name`] && blank(d.name)) e[`${at}.name`] = 'Enter the department name.';
    if (d.positions.length === 0) e[`${at}.positions`] = 'Add at least one position.';
    d.positions.forEach((p, j) => {
      const pat = `${at}.positions[${j}]`;
      if (!e[`${pat}.title`] && blank(p.title)) e[`${pat}.title`] = 'Enter the position title.';
      if (!e[`${pat}.quota`] && quotaValue(p.quota) === null)
        e[`${pat}.quota`] = 'Enter a quota from 1 to 50.';
      if (!e[`${pat}.description`] && blank(p.description))
        e[`${pat}.description`] = 'Enter the position description.';
      if (!e[`${pat}.requirements`] && blank(p.requirements))
        e[`${pat}.requirements`] = 'Enter the requirements.';
    });
  });
  return e;
}

export const hasErrors = (e) => Object.keys(e).length > 0;

/** Moves the keyboard focus to the first field with an error (fields carry their key in data-field). */
export function focusFirstError(errors) {
  const keys = Object.keys(errors);
  if (!keys.length) return;
  requestAnimationFrame(() => {
    const all = Array.from(document.querySelectorAll('[data-field]'));
    const el = all.find((x) => keys.includes(x.getAttribute('data-field')));
    if (el) el.focus();
  });
}
