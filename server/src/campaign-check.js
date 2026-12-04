// R1 — checks on a campaign body (docs/api/04-campaign.md, "The campaign object").
//
// checkCampaign(body) → { typeErrors, missing }
//   typeErrors: a wrong type or a limit; Save as Draft and Publish both refuse them.
//   missing:    what publishing needs (required fields, impossible dates, a
//               department with no position, a position with no quota). Save as
//               Draft allows them; Publish refuses them and keeps the body as the draft.
// Keys are the paths the front end names its inputs with:
//   departments[0].positions[1].quota
//
// normaliseCampaign(body, newId) → the body as the draft stores it: only the
// known fields, and an id for every new department and position.

import { isString } from './validate.js';

const TEXT_LIMITS = { name: 120, hostClub: 120, description: 2000, instructions: 2000 };
const LABELS = { name: 'The campaign name', hostClub: 'The host club', description: 'The description', instructions: 'The instructions' };
const DATE_FIELDS = ['opensOn', 'closesOn', 'interviewDate'];

const REQUIRED = {
  name: 'Enter the campaign name.',
  hostClub: 'Enter the host club.',
  description: 'Enter a description.',
  opensOn: 'Enter the opening date.',
  closesOn: 'Enter the closing date.',
  interviewDate: 'Enter the interview date.',
  instructions: 'Enter the application instructions.',
};

export const MAX_DEPARTMENTS = 10;
export const MAX_POSITIONS = 10;

/** A real calendar date written YYYY-MM-DD. */
export const isDate = (v) =>
  isString(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const blank = (v) => !isString(v) || !v.trim();
const isQuota = (v) => Number.isInteger(v) && v >= 1 && v <= 50;

export function checkCampaign(b) {
  const typeErrors = {};
  const missing = {};
  if (!isObject(b)) return { typeErrors: { name: 'Send the campaign as a JSON object.' }, missing };

  for (const [k, limit] of Object.entries(TEXT_LIMITS)) {
    const v = b[k] ?? '';
    if (!isString(v) || v.length > limit) typeErrors[k] = `${LABELS[k]} must be text of at most ${limit} characters.`;
  }
  for (const k of DATE_FIELDS) {
    const v = b[k] ?? '';
    if (!isString(v) || (v !== '' && !isDate(v))) typeErrors[k] = 'Enter a date as YYYY-MM-DD.';
  }

  const deps = b.departments ?? [];
  if (!Array.isArray(deps) || deps.length > MAX_DEPARTMENTS) {
    typeErrors.departments = `Add at most ${MAX_DEPARTMENTS} departments.`;
  } else {
    deps.forEach((d, i) => {
      const at = `departments[${i}]`;
      if (!isObject(d)) {
        typeErrors[at] = 'Each department must be an object.';
        return;
      }
      if (d.id != null && !isString(d.id)) typeErrors[`${at}.id`] = 'The id must be text or null.';
      if (!isString(d.name ?? '') || (d.name ?? '').length > 80) typeErrors[`${at}.name`] = 'The department name must be text of at most 80 characters.';
      const ps = d.positions ?? [];
      if (!Array.isArray(ps) || ps.length > MAX_POSITIONS) {
        typeErrors[`${at}.positions`] = `Add at most ${MAX_POSITIONS} positions.`;
        return;
      }
      ps.forEach((p, j) => {
        const pat = `${at}.positions[${j}]`;
        if (!isObject(p)) {
          typeErrors[pat] = 'Each position must be an object.';
          return;
        }
        if (p.id != null && !isString(p.id)) typeErrors[`${pat}.id`] = 'The id must be text or null.';
        if (!isString(p.title ?? '') || (p.title ?? '').length > 80) typeErrors[`${pat}.title`] = 'The title must be text of at most 80 characters.';
        if (p.quota != null && !isQuota(p.quota)) typeErrors[`${pat}.quota`] = 'Enter a quota from 1 to 50.';
        for (const k of ['description', 'requirements']) {
          if (!isString(p[k] ?? '') || (p[k] ?? '').length > 1000) typeErrors[`${pat}.${k}`] = `The ${k} must be text of at most 1000 characters.`;
        }
      });
    });
  }

  // What publishing needs.
  for (const [k, message] of Object.entries(REQUIRED)) if (blank(b[k])) missing[k] = message;
  const datesOk = (...ks) => ks.every((k) => !typeErrors[k] && !missing[k]);
  // Dates written YYYY-MM-DD compare correctly as text.
  if (datesOk('opensOn', 'closesOn') && b.closesOn <= b.opensOn) missing.closesOn = 'The closing date must be after the opening date.';
  if (datesOk('closesOn', 'interviewDate') && b.interviewDate <= b.closesOn) missing.interviewDate = 'The interview date must be after the closing date.';

  if (Array.isArray(deps)) {
    if (deps.length === 0) missing.departments = 'Add at least one department.';
    deps.forEach((d, i) => {
      if (!isObject(d)) return;
      const at = `departments[${i}]`;
      if (blank(d.name)) missing[`${at}.name`] = 'Enter the department name.';
      const ps = Array.isArray(d.positions) ? d.positions : [];
      if (ps.length === 0) missing[`${at}.positions`] = 'Add at least one position.';
      ps.forEach((p, j) => {
        if (!isObject(p)) return;
        const pat = `${at}.positions[${j}]`;
        if (blank(p.title)) missing[`${pat}.title`] = 'Enter the position title.';
        if (!isQuota(p.quota)) missing[`${pat}.quota`] = 'Enter a quota from 1 to 50.';
        if (blank(p.description)) missing[`${pat}.description`] = 'Enter the position description.';
        if (blank(p.requirements)) missing[`${pat}.requirements`] = 'Enter the requirements.';
      });
    });
  }
  // A field with a wrong type has one message, the type error.
  for (const k of Object.keys(typeErrors)) delete missing[k];
  return { typeErrors, missing };
}

/**
 * The body as the draft keeps it. Only the fields of the campaign object are
 * kept (an unknown field is ignored, never stored). `newId(prefix)` names a
 * new department or position; `known` holds the ids that already exist, so an
 * id the client made up is replaced too.
 */
export function normaliseCampaign(b, { newId, known }) {
  const idFor = (id, prefix) => (isString(id) && known.has(id) ? id : newId(prefix));
  const text = (v) => (isString(v) ? v : '');
  // Only objects, at most the allowed number: a draft never holds more than the form can show.
  const list = (v) => (Array.isArray(v) ? v.filter(isObject).slice(0, MAX_DEPARTMENTS) : []);
  return {
    name: text(b.name),
    hostClub: text(b.hostClub),
    description: text(b.description),
    opensOn: text(b.opensOn),
    closesOn: text(b.closesOn),
    interviewDate: text(b.interviewDate),
    instructions: text(b.instructions),
    departments: list(b.departments).map((d) => ({
      id: idFor(d.id, 'dep'),
      name: text(d.name),
      positions: list(d.positions).map((p) => ({
        id: idFor(p.id, 'pos'),
        title: text(p.title),
        quota: Number.isInteger(p.quota) ? p.quota : null,
        description: text(p.description),
        requirements: text(p.requirements),
      })),
    })),
  };
}
