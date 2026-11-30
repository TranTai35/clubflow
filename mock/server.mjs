// ClubFlow PA#3 mock API.
//
//   node mock/server.mjs                      → http://localhost:3001
//   PORT=4000 MOCK_MODE=slow node mock/server.mjs
//
// Node's built-in modules only: no npm install. It answers as docs/api/ says,
// starts from the data in mock/data/, keeps every change in memory and starts
// over when restarted. One log line per request: method, path, status.
//
// MOCK_MODE
//   normal  answers after ~150 ms (default)
//   slow    answers after 2 s
//   error   500 with the error shape for every request except sign-in
//   empty   every list in an answer is [] (single objects still answer)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, 'data');
const PORT = Number(process.env.PORT) || 3001;
const MODE = (process.env.MOCK_MODE || 'normal').toLowerCase();
const MODES = ['normal', 'slow', 'error', 'empty'];
if (!MODES.includes(MODE)) {
  console.error(`MOCK_MODE must be one of ${MODES.join(', ')} (got "${MODE}")`);
  process.exit(1);
}
const DELAY = MODE === 'slow' ? 2000 : 150;

// ------------------------------------------------------------------ state

const readJson = (name) => JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
const clone = (v) => JSON.parse(JSON.stringify(v));
const SAMPLE_CV = fs.readFileSync(path.join(DATA, 'sample-cv.pdf'));

const users = readJson('users.json');
const rooms = readJson('rooms.json');
const seedCampaign = readJson('campaign.json');
const { slots, publishedAt: seedPublishedAt, ...campaignFields } = seedCampaign;

const state = {
  published: clone(campaignFields),
  draft: clone(campaignFields),
  phase: 'open',
  publishedAt: seedPublishedAt,
  draftSavedAt: null,
  slots,
  setup: readJson('setup.json'),
  applications: readJson('applications.json').map((a) => ({ ...a, result: null })),
  assessments: {}, // applicationId → assessment
  schedule: { status: 'none', parameters: null, rows: [], savedAt: null, confirmedAt: null, hasUnsavedChanges: false },
  notifications: [],
  counters: { notification: 0, department: 0, position: 0 },
};

const now = () => {
  // ISO 8601 with the +07:00 offset, as the contract writes moments
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  return d.toISOString().replace(/\.\d{3}Z$/, '+07:00');
};

// ------------------------------------------------------------------ errors

class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
const fail = (status, code, message, details = {}) => { throw new ApiError(status, code, message, details); };
const validation = (details, message = 'Some fields need attention.') => fail(400, 'VALIDATION_ERROR', message, details);
const forbidden = () => fail(403, 'FORBIDDEN', 'Your role cannot do this.');
const LOCKED = () => fail(409, 'CAMPAIGN_LOCKED', 'The schedule is confirmed: the campaign is read-only.');
const CONFIRMED = () => fail(409, 'SCHEDULE_CONFIRMED', 'The schedule is confirmed and can no longer change.');

// ------------------------------------------------------------------ helpers

const isStr = (v) => typeof v === 'string';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const overlaps = (a, b) => a.s < b.e && b.s < a.e;
const within = (ranges, s, e) => ranges.some((r) => toMin(r.start) <= s && e <= toMin(r.end));
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;

/** "09:00–10:00, 13:00–14:00", joining ranges that touch. */
function rangesText(ranges) {
  const sorted = ranges.map((r) => [toMin(r.start), toMin(r.end)]).sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  return merged.map(([s, e]) => `${toTime(s)}–${toTime(e)}`).join(', ');
}

const userById = (id) => users.find((u) => u.id === id);
const roomById = (id) => rooms.find((r) => r.id === id);
const appById = (id) => state.applications.find((a) => a.id === id);
const slotById = (id) => state.slots.find((s) => s.id === id);

function positionOf(id, campaign = state.published) {
  for (const d of campaign.departments) {
    const p = d.positions.find((x) => x.id === id);
    if (p) return { ...p, department: d.name };
  }
  return null;
}

// ------------------------------------------------------------------ views

function publicCampaign() {
  const { id, name, hostClub, description, opensOn, closesOn, interviewDate, instructions, departments } = state.published;
  return { id, name, hostClub, description, opensOn, closesOn, interviewDate, instructions, phase: state.phase, departments: clone(departments) };
}

function draftCampaign() {
  const { id, name, hostClub, description, opensOn, closesOn, interviewDate, instructions, departments } = state.draft;
  return {
    id, name, hostClub, description, opensOn, closesOn, interviewDate, instructions, departments: clone(departments),
    phase: state.phase,
    publishedAt: state.publishedAt,
    draftSavedAt: state.draftSavedAt,
    hasUnpublishedChanges: state.draftSavedAt !== null,
  };
}

function confirmedRow(appId) {
  if (state.schedule.status !== 'confirmed') return null;
  return state.schedule.rows.find((r) => r.applicationId === appId && r.start) || null;
}

function appSummary(a, user) {
  const pos = positionOf(a.positionId);
  const row = confirmedRow(a.id);
  let result = null;
  if (a.result && (user.role === 'executive' || a.result.publishedAt)) result = { decision: a.result.decision, publishedAt: a.result.publishedAt };
  return {
    id: a.id,
    applicant: { id: a.applicantId, name: a.fullName, studentId: a.studentId, email: a.email },
    position: { id: a.positionId, title: pos?.title ?? '(removed)', department: pos?.department ?? '' },
    submittedAt: a.submittedAt,
    status: a.status,
    interview: row ? { date: state.schedule.parameters.date, start: row.start, end: row.end, room: roomById(row.roomId)?.name ?? row.roomId } : null,
    result,
  };
}

function appDetail(a, user) {
  const d = {
    ...appSummary(a, user),
    phone: a.phone,
    faculty: a.faculty,
    statement: a.statement,
    availability: a.availability.map((id) => slotById(id)).filter(Boolean).map((s) => ({ id: s.id, start: s.start, end: s.end })),
    cv: { fileName: a.cv.fileName, size: a.cv.size },
  };
  if (user.role === 'executive') d.note = a.note;
  return d;
}

/** The rows of the draft as the API shows them, with every overlap checked. */
function scheduleRows() {
  const shortlisted = state.applications.filter((a) => a.status === 'shortlisted').sort((x, y) => x.id.localeCompare(y.id));
  const stored = new Map(state.schedule.rows.map((r) => [r.applicationId, r]));
  const rows = shortlisted.map((a) => {
    const r = stored.get(a.id);
    if (r) return { ...r, app: a };
    return { applicationId: a.id, start: null, end: null, interviewerId: null, roomId: null, unassignedReason: 'Shortlisted after the draft was generated. Use + Assign Slot or generate again.', app: a };
  });
  return rows.map((r) => {
    const pos = positionOf(r.app.positionId);
    const base = {
      applicationId: r.applicationId,
      applicant: { id: r.app.applicantId, name: r.app.fullName },
      position: { id: r.app.positionId, title: pos?.title ?? '' },
      start: r.start,
      end: r.end,
      interviewer: r.interviewerId ? { id: r.interviewerId, name: userById(r.interviewerId)?.name ?? r.interviewerId } : null,
      room: r.roomId ? { id: r.roomId, name: roomById(r.roomId)?.name ?? r.roomId } : null,
      status: 'proposed',
      reason: null,
      conflictsWith: [],
    };
    if (!r.start) return { ...base, status: 'unassigned', reason: r.unassignedReason };
    const me = { s: toMin(r.start), e: toMin(r.end) };
    const reasons = [];
    for (const o of rows) {
      if (o === r || !o.start) continue;
      const span = { s: toMin(o.start), e: toMin(o.end) };
      if (!overlaps(me, span)) continue;
      const at = `${o.start}–${o.end}`;
      let hit = false;
      if (o.app.applicantId === r.app.applicantId) { reasons.push(`${r.app.fullName} also has ${o.applicationId} at ${at}.`); hit = true; }
      if (o.interviewerId === r.interviewerId) { reasons.push(`${userById(r.interviewerId)?.name} also interviews ${o.applicationId} at ${at}.`); hit = true; }
      if (o.roomId === r.roomId) { reasons.push(`${roomById(r.roomId)?.name} is also booked for ${o.applicationId} at ${at}.`); hit = true; }
      if (hit) base.conflictsWith.push(o.applicationId);
    }
    if (reasons.length) return { ...base, status: 'conflict', reason: reasons.join(' ') };
    return base;
  });
}

function scheduleView() {
  const s = state.schedule;
  return {
    status: s.status,
    parameters: s.parameters ? clone(s.parameters) : null,
    rows: s.status === 'none' ? [] : scheduleRows(),
    savedAt: s.savedAt,
    confirmedAt: s.confirmedAt,
    hasUnsavedChanges: s.hasUnsavedChanges,
  };
}

function setupView() {
  const byId = new Map(state.setup.interviewers.map((i) => [i.id, i]));
  return {
    interviewDate: state.published.interviewDate,
    slotDuration: state.setup.slotDuration,
    roomIds: [...state.setup.roomIds],
    interviewers: users.filter((u) => u.role === 'interviewer').map((u) => ({
      id: u.id,
      name: u.name,
      positionIds: [...(byId.get(u.id)?.positionIds ?? [])],
      availability: clone(byId.get(u.id)?.availability ?? []),
    })),
    locked: state.phase === 'confirmed',
  };
}

function interviewView(row, user, withApplication = false) {
  const a = appById(row.applicationId);
  const pos = positionOf(a.positionId);
  const as = state.assessments[a.id];
  const v = {
    applicationId: a.id,
    applicant: { id: a.applicantId, name: a.fullName },
    position: { id: a.positionId, title: pos?.title ?? '' },
    date: state.schedule.parameters.date,
    start: row.start,
    end: row.end,
    room: { id: row.roomId, name: roomById(row.roomId)?.name ?? row.roomId },
    interviewer: { id: row.interviewerId, name: userById(row.interviewerId)?.name ?? row.interviewerId },
    assessment: as ? { score: as.score, recommendation: as.recommendation, comments: as.comments, submittedAt: as.submittedAt } : null,
    result: user.role === 'executive' && a.result ? { decision: a.result.decision, publishedAt: a.result.publishedAt } : null,
  };
  if (withApplication) {
    v.application = { studentId: a.studentId, email: a.email, phone: a.phone, faculty: a.faculty, statement: a.statement, cv: { fileName: a.cv.fileName, size: a.cv.size } };
  }
  return v;
}

const confirmedRows = () => (state.schedule.status === 'confirmed' ? state.schedule.rows.filter((r) => r.start) : []);
const sortRows = (rows) => [...rows].sort((x, y) => toMin(x.start) - toMin(y.start) || x.applicationId.localeCompare(y.applicationId));

function notify(a, kind, message) {
  state.counters.notification += 1;
  state.notifications.push({ id: `n-${state.counters.notification}`, userId: a.applicantId, applicationId: a.id, kind, message, createdAt: now(), read: false });
}
const notificationView = (n) => ({ id: n.id, applicationId: n.applicationId, kind: n.kind, message: n.message, createdAt: n.createdAt, read: n.read });

// ------------------------------------------------------------------ campaign validation

const TEXT_LIMITS = { name: 120, hostClub: 120, description: 2000, instructions: 2000 };
const LABELS = { name: 'The campaign name', hostClub: 'The host club', description: 'The description', instructions: 'The instructions' };

/** Returns { typeErrors, missing } for a campaign body. */
function checkCampaign(b) {
  const typeErrors = {};
  const missing = {};
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { typeErrors: { name: 'Send the campaign as a JSON object.' }, missing };
  for (const [k, limit] of Object.entries(TEXT_LIMITS)) {
    const v = b[k] ?? '';
    if (!isStr(v) || v.length > limit) typeErrors[k] = `${LABELS[k]} must be text of at most ${limit} characters.`;
  }
  for (const k of ['opensOn', 'closesOn', 'interviewDate']) {
    const v = b[k] ?? '';
    if (!isStr(v) || (v !== '' && !isDate(v))) typeErrors[k] = 'Enter a date as YYYY-MM-DD.';
  }
  const deps = b.departments ?? [];
  if (!Array.isArray(deps) || deps.length > 10) typeErrors.departments = 'Add at most 10 departments.';
  else {
    deps.forEach((d, i) => {
      const at = `departments[${i}]`;
      if (!d || typeof d !== 'object') { typeErrors[at] = 'Each department must be an object.'; return; }
      if (d.id != null && !isStr(d.id)) typeErrors[`${at}.id`] = 'The id must be text or null.';
      if (!isStr(d.name ?? '') || (d.name ?? '').length > 80) typeErrors[`${at}.name`] = 'The department name must be text of at most 80 characters.';
      const ps = d.positions ?? [];
      if (!Array.isArray(ps) || ps.length > 10) { typeErrors[`${at}.positions`] = 'Add at most 10 positions.'; return; }
      ps.forEach((p, j) => {
        const pat = `${at}.positions[${j}]`;
        if (!p || typeof p !== 'object') { typeErrors[pat] = 'Each position must be an object.'; return; }
        if (p.id != null && !isStr(p.id)) typeErrors[`${pat}.id`] = 'The id must be text or null.';
        if (!isStr(p.title ?? '') || (p.title ?? '').length > 80) typeErrors[`${pat}.title`] = 'The title must be text of at most 80 characters.';
        if (p.quota != null && !(Number.isInteger(p.quota) && p.quota >= 1 && p.quota <= 50)) typeErrors[`${pat}.quota`] = 'Enter a quota from 1 to 50.';
        for (const k of ['description', 'requirements']) {
          if (!isStr(p[k] ?? '') || (p[k] ?? '').length > 1000) typeErrors[`${pat}.${k}`] = `The ${k} must be text of at most 1000 characters.`;
        }
      });
    });
  }
  // what publishing needs
  const blank = (v) => !isStr(v) || !v.trim();
  const need = { name: 'Enter the campaign name.', hostClub: 'Enter the host club.', description: 'Enter a description.', opensOn: 'Enter the opening date.', closesOn: 'Enter the closing date.', interviewDate: 'Enter the interview date.', instructions: 'Enter the application instructions.' };
  for (const [k, msg] of Object.entries(need)) if (blank(b[k])) missing[k] = msg;
  if (!typeErrors.opensOn && !typeErrors.closesOn && !missing.opensOn && !missing.closesOn && b.closesOn <= b.opensOn) missing.closesOn = 'The closing date must be after the opening date.';
  if (!typeErrors.closesOn && !typeErrors.interviewDate && !missing.closesOn && !missing.interviewDate && b.interviewDate <= b.closesOn) missing.interviewDate = 'The interview date must be after the closing date.';
  if (Array.isArray(deps)) {
    if (deps.length === 0) missing.departments = 'Add at least one department.';
    deps.forEach((d, i) => {
      if (!d || typeof d !== 'object') return;
      const at = `departments[${i}]`;
      if (blank(d.name)) missing[`${at}.name`] = 'Enter the department name.';
      const ps = Array.isArray(d.positions) ? d.positions : [];
      if (ps.length === 0) missing[`${at}.positions`] = 'Add at least one position.';
      ps.forEach((p, j) => {
        if (!p || typeof p !== 'object') return;
        const pat = `${at}.positions[${j}]`;
        if (blank(p.title)) missing[`${pat}.title`] = 'Enter the position title.';
        if (p.quota == null) missing[`${pat}.quota`] = 'Enter a quota from 1 to 50.';
        if (blank(p.description)) missing[`${pat}.description`] = 'Enter the position description.';
        if (blank(p.requirements)) missing[`${pat}.requirements`] = 'Enter the requirements.';
      });
    });
  }
  for (const k of Object.keys(typeErrors)) delete missing[k];
  return { typeErrors, missing };
}

/** The body as stored: only the known fields, new rows given ids. */
function normaliseCampaign(b) {
  return {
    id: state.draft.id,
    name: b.name ?? '',
    hostClub: b.hostClub ?? '',
    description: b.description ?? '',
    opensOn: b.opensOn ?? '',
    closesOn: b.closesOn ?? '',
    interviewDate: b.interviewDate ?? '',
    instructions: b.instructions ?? '',
    departments: (b.departments ?? []).map((d) => ({
      id: d.id || `dep-${++state.counters.department}`,
      name: d.name ?? '',
      positions: (d.positions ?? []).map((p) => ({
        id: p.id || `pos-${++state.counters.position}`,
        title: p.title ?? '',
        quota: p.quota ?? null,
        description: p.description ?? '',
        requirements: p.requirements ?? '',
      })),
    })),
  };
}

// ------------------------------------------------------------------ scheduling

function interviewersFor(positionId) {
  return state.setup.interviewers.filter((i) => i.positionIds.includes(positionId) && userById(i.id)?.role === 'interviewer');
}
const appRanges = (a) => a.availability.map(slotById).filter(Boolean);

/** First time, interviewer and room for one application; `busy` lists the assignments to avoid. */
function firstFit(a, params, busy, { checkApplicant }) {
  const dur = params.duration;
  const ws = toMin(params.windowStart);
  const we = toMin(params.windowEnd);
  const ivs = interviewersFor(a.positionId);
  const title = positionOf(a.positionId)?.title ?? a.positionId;
  if (!ivs.length) return { reason: `No interviewer is assigned to ${title}.` };
  let shared = false;
  let ivFree = false;
  for (let t = ws; t + dur <= we; t += dur) {
    const span = { s: t, e: t + dur };
    if (!within(appRanges(a), span.s, span.e)) continue;
    if (checkApplicant && busy.some((b) => b.applicantId === a.applicantId && overlaps(b, span))) continue;
    for (const iv of ivs) {
      if (!within(iv.availability, span.s, span.e)) continue;
      shared = true;
      if (busy.some((b) => b.interviewerId === iv.id && overlaps(b, span))) continue;
      ivFree = true;
      const room = state.setup.roomIds.find((r) => !busy.some((b) => b.roomId === r && overlaps(b, span)));
      if (room) return { start: toTime(span.s), end: toTime(span.e), interviewerId: iv.id, roomId: room };
    }
  }
  if (!shared) return { reason: `No time in the window when the applicant and a ${title} interviewer are both available.` };
  if (!ivFree) return { reason: `Every ${title} interviewer is already busy at the times the applicant is available.` };
  return { reason: `No room is free at a time when the applicant and a ${title} interviewer are both available.` };
}

const busyOf = (rows, exceptId) => rows.filter((r) => r.start && r.applicationId !== exceptId).map((r) => ({
  s: toMin(r.start), e: toMin(r.end), interviewerId: r.interviewerId, roomId: r.roomId, applicantId: appById(r.applicationId).applicantId,
}));

function generate(params) {
  const shortlisted = state.applications.filter((a) => a.status === 'shortlisted').sort((x, y) => x.id.localeCompare(y.id));
  const rows = [];
  for (const a of shortlisted) {
    // each application is placed on its own; overlaps of the same applicant are found by the check afterwards
    const fit = firstFit(a, params, busyOf(rows), { checkApplicant: false });
    rows.push(fit.reason
      ? { applicationId: a.id, start: null, end: null, interviewerId: null, roomId: null, unassignedReason: fit.reason }
      : { applicationId: a.id, ...fit, unassignedReason: null });
  }
  return rows;
}

/** Stored rows, including shortlisted applications missing from the draft. */
function storedRows() {
  const view = scheduleRows();
  return view.map((v) => state.schedule.rows.find((r) => r.applicationId === v.applicationId)
    || { applicationId: v.applicationId, start: null, end: null, interviewerId: null, roomId: null, unassignedReason: v.reason });
}

// ------------------------------------------------------------------ request parsing

function readBody(req, limit = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new ApiError(400, 'VALIDATION_ERROR', 'The request is too large.', {})); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseJson(buf) {
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    return fail(400, 'VALIDATION_ERROR', 'The body is not valid JSON.', {});
  }
}

/** multipart/form-data → { fields: {name: [values]}, files: {name: {filename, type, data}} } */
function parseMultipart(buf, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) fail(400, 'VALIDATION_ERROR', 'Send the form as multipart/form-data.', {});
  const boundary = Buffer.from(`--${m[1] || m[2]}`);
  const fields = {};
  const files = {};
  let pos = buf.indexOf(boundary);
  while (pos !== -1) {
    const start = pos + boundary.length;
    if (buf.slice(start, start + 2).toString() === '--') break;
    const next = buf.indexOf(boundary, start);
    if (next === -1) break;
    const part = buf.slice(start + 2, next - 2); // skip CRLF after the boundary and before the next one
    const headEnd = part.indexOf('\r\n\r\n');
    if (headEnd !== -1) {
      const head = part.slice(0, headEnd).toString('utf8');
      const data = part.slice(headEnd + 4);
      const name = /name="([^"]*)"/i.exec(head)?.[1];
      const filename = /filename="([^"]*)"/i.exec(head)?.[1];
      const type = /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() || '';
      if (name != null) {
        if (filename !== undefined) files[name] = { filename, type, data };
        else (fields[name] ||= []).push(data.toString('utf8'));
      }
    }
    pos = next;
  }
  return { fields, files };
}

// ------------------------------------------------------------------ auth

function currentUser(req) {
  const h = req.headers.authorization || '';
  const m = /^Bearer\s+token-(\S+)$/.exec(h);
  const u = m && userById(m[1]);
  return u || null;
}

function need(req, ...roles) {
  const u = currentUser(req);
  if (!u) fail(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  if (roles.length && !roles.includes(u.role)) forbidden();
  return u;
}

// ------------------------------------------------------------------ routes

const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const re = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })}/?$`);
  routes.push({ method, re, keys, handler });
};

// --- auth
route('POST', '/api/auth/login', async (req) => {
  const b = parseJson(await readBody(req));
  const details = {};
  if (!isStr(b.email) || !EMAIL.test(b.email) || b.email.length > 254) details.email = 'Enter an e-mail address.';
  if (!isStr(b.password) || !b.password || b.password.length > 100) details.password = 'Enter your password.';
  if (Object.keys(details).length) validation(details);
  const u = users.find((x) => x.email.toLowerCase() === b.email.toLowerCase() && x.password === b.password);
  if (!u) fail(401, 'INVALID_CREDENTIALS', 'The e-mail or the password is wrong.');
  return [200, { token: `token-${u.id}`, user: { id: u.id, name: u.name, role: u.role } }];
});

// --- rooms and setup
route('GET', '/api/rooms', async (req) => {
  need(req, 'executive');
  return [200, { items: clone(rooms) }];
});

route('GET', '/api/interview-setup', async (req) => {
  need(req, 'executive');
  return [200, { setup: setupView() }];
});

route('PUT', '/api/interview-setup', async (req) => {
  need(req, 'executive');
  if (state.phase === 'confirmed') LOCKED();
  const b = parseJson(await readBody(req));
  const d = {};
  if (![15, 20, 30].includes(b.slotDuration)) d.slotDuration = 'Choose 15, 20 or 30 minutes.';
  if (!Array.isArray(b.roomIds) || b.roomIds.length === 0) d.roomIds = 'Choose at least one room.';
  else if (b.roomIds.some((r) => !roomById(r)) || new Set(b.roomIds).size !== b.roomIds.length) d.roomIds = 'Choose rooms from the list, each once.';
  const positionIds = state.published.departments.flatMap((x) => x.positions.map((p) => p.id));
  const seen = new Set();
  if (!Array.isArray(b.interviewers)) d.interviewers = 'Send the list of interviewers.';
  else {
    b.interviewers.forEach((iv, i) => {
      const at = `interviewers[${i}]`;
      if (!iv || typeof iv !== 'object') { d[at] = 'Each interviewer must be an object.'; return; }
      if (userById(iv.id)?.role !== 'interviewer') d[`${at}.id`] = 'Choose an interviewer account.';
      else if (seen.has(iv.id)) d[`${at}.id`] = 'This interviewer is listed twice.';
      seen.add(iv.id);
      if (!Array.isArray(iv.positionIds) || iv.positionIds.length === 0) d[`${at}.positionIds`] = 'Choose at least one position.';
      else if (iv.positionIds.some((p) => !positionIds.includes(p))) d[`${at}.positionIds`] = 'Choose positions of this campaign.';
      if (!Array.isArray(iv.availability) || iv.availability.length > 10) { d[`${at}.availability`] = 'Add at most 10 time ranges.'; return; }
      iv.availability.forEach((r, j) => {
        const rat = `${at}.availability[${j}]`;
        const okTime = (t) => isStr(t) && TIME.test(t) && toMin(t) >= 7 * 60 && toMin(t) <= 20 * 60 && toMin(t) % 5 === 0;
        if (!r || !okTime(r.start)) d[`${rat}.start`] = 'Enter a time between 07:00 and 20:00.';
        if (!r || !okTime(r.end)) d[`${rat}.end`] = 'Enter a time between 07:00 and 20:00.';
        else if (okTime(r.start) && toMin(r.end) <= toMin(r.start)) d[`${rat}.end`] = 'The end must be later than the start.';
      });
    });
  }
  if (Object.keys(d).length) validation(d);
  state.setup = {
    slotDuration: b.slotDuration,
    roomIds: [...b.roomIds],
    interviewers: b.interviewers.map((iv) => ({ id: iv.id, positionIds: [...iv.positionIds], availability: iv.availability.map((r) => ({ start: r.start, end: r.end })) })),
  };
  return [200, { setup: setupView() }];
});

// --- applications
route('GET', '/api/applications', async (req) => {
  const u = need(req, 'executive', 'applicant');
  const list = state.applications.filter((a) => u.role === 'executive' || a.applicantId === u.id).sort((x, y) => x.id.localeCompare(y.id));
  return [200, { items: list.map((a) => appSummary(a, u)) }];
});

route('POST', '/api/applications', async (req) => {
  const u = need(req, 'applicant');
  if (state.phase !== 'open') fail(409, 'CAMPAIGN_CLOSED', 'Applications for this campaign are closed.');
  const { fields, files } = parseMultipart(await readBody(req), req.headers['content-type']);
  const f = (k) => (fields[k]?.[0] ?? '').trim();
  const d = {};
  const pos = positionOf(f('positionId'));
  if (!pos) d.positionId = 'Choose a position of this campaign.';
  if (f('fullName').length < 2 || f('fullName').length > 100) d.fullName = 'Enter your full name.';
  if (!/^\d{8}$/.test(f('studentId'))) d.studentId = 'Enter your 8-digit student ID.';
  if (!EMAIL.test(f('email'))) d.email = 'Enter an e-mail address.';
  if (!/^0\d{9}$/.test(f('phone'))) d.phone = 'Enter a 10-digit phone number starting with 0.';
  if (f('faculty').length < 2 || f('faculty').length > 100) d.faculty = 'Enter your faculty or major.';
  const statement = fields.statement?.[0] ?? '';
  const n = words(statement);
  if (n === 0) d.statement = 'Write your motivation statement.';
  else if (n > 300) d.statement = `Keep the statement to 300 words or fewer (it has ${n}).`;
  const avail = (fields.availability ?? []).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);
  if (avail.length === 0) d.availability = 'Choose at least one time you are available.';
  else if (avail.some((id) => !slotById(id))) d.availability = 'Choose times from the club\'s slots.';
  const cv = files.cv;
  if (!cv || !cv.data.length) d.cv = 'Attach your CV as a PDF.';
  else if (cv.data.slice(0, 4).toString('latin1') !== '%PDF') d.cv = 'The CV must be a PDF file.';
  else if (cv.data.length > 5 * 1024 * 1024) d.cv = 'The CV must be at most 5 MB.';
  if (Object.keys(d).length) validation(d);
  const existing = state.applications.find((a) => a.applicantId === u.id && a.positionId === f('positionId'));
  if (existing) fail(409, 'DUPLICATE_APPLICATION', 'You already applied for this position.', { applicationId: existing.id });
  const next = Math.max(0, ...state.applications.map((a) => Number(a.id.slice(1)))) + 1;
  const a = {
    id: `A${String(next).padStart(2, '0')}`,
    applicantId: u.id,
    positionId: f('positionId'),
    fullName: f('fullName'),
    studentId: f('studentId'),
    email: f('email'),
    phone: f('phone'),
    faculty: f('faculty'),
    statement: statement.trim(),
    availability: [...new Set(avail)],
    cv: { fileName: cv.filename || 'cv.pdf', size: cv.data.length },
    note: '',
    status: 'submitted',
    submittedAt: now(),
    result: null,
  };
  state.applications.push(a);
  return [201, { application: appDetail(a, u) }];
});

function ownApp(req, id, ...roles) {
  const u = need(req, ...roles);
  const a = appById(id);
  if (u.role === 'applicant' && a && a.applicantId !== u.id) forbidden();
  if (!a) fail(404, 'NOT_FOUND', `There is no application ${id}.`);
  return { u, a };
}

route('GET', '/api/applications/:id', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive', 'applicant');
  return [200, { application: appDetail(a, u) }];
});

route('GET', '/api/applications/:id/cv', async (req, { id }) => {
  const u = need(req);
  const a = appById(id);
  if (u.role === 'applicant' && a && a.applicantId !== u.id) forbidden();
  if (u.role === 'interviewer' && confirmedRow(id)?.interviewerId !== u.id) forbidden();
  if (!a) fail(404, 'NOT_FOUND', `There is no application ${id}.`);
  return [200, SAMPLE_CV, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${a.cv.fileName}"` }];
});

route('PATCH', '/api/applications/:id/status', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (state.phase === 'confirmed') LOCKED();
  const b = parseJson(await readBody(req));
  if (!['shortlisted', 'rejected'].includes(b.status)) validation({ status: 'Choose shortlisted or rejected.' });
  a.status = b.status;
  if (state.schedule.status === 'draft') state.schedule.hasUnsavedChanges = true;
  return [200, { application: appDetail(a, u) }];
});

route('PUT', '/api/applications/:id/note', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (state.phase === 'confirmed') LOCKED();
  const b = parseJson(await readBody(req));
  if (!isStr(b.note) || b.note.length > 1000) validation({ note: 'The note must be text of at most 1000 characters.' });
  a.note = b.note;
  return [200, { application: appDetail(a, u) }];
});

// --- campaign
route('GET', '/api/campaign', async () => [200, { campaign: publicCampaign() }]);
route('GET', '/api/campaign/slots', async () => [200, { items: clone(state.slots) }]);

route('GET', '/api/campaign/draft', async (req) => {
  need(req, 'executive');
  return [200, { campaign: draftCampaign() }];
});

route('PUT', '/api/campaign/draft', async (req) => {
  need(req, 'executive');
  if (state.phase === 'confirmed') LOCKED();
  const b = parseJson(await readBody(req));
  const { typeErrors } = checkCampaign(b);
  if (Object.keys(typeErrors).length) validation(typeErrors);
  state.draft = normaliseCampaign(b);
  state.draftSavedAt = now();
  return [200, { campaign: draftCampaign() }];
});

route('POST', '/api/campaign/publish', async (req) => {
  need(req, 'executive');
  if (state.phase === 'confirmed') LOCKED();
  const b = parseJson(await readBody(req));
  const { typeErrors, missing } = checkCampaign(b);
  if (Object.keys(typeErrors).length) validation({ ...typeErrors, ...missing }, 'The campaign cannot be published yet.');
  if (Object.keys(missing).length) {
    state.draft = normaliseCampaign(b);
    state.draftSavedAt = now();
    validation(missing, 'The campaign cannot be published yet.');
  }
  const kept = new Set(b.departments.flatMap((d) => d.positions.map((p) => p.id)).filter(Boolean));
  const inUse = {};
  for (const a of state.applications) {
    if (!kept.has(a.positionId)) {
      const pos = positionOf(a.positionId);
      const count = state.applications.filter((x) => x.positionId === a.positionId).length;
      inUse[a.positionId] = `${pos?.title ?? a.positionId} has ${count} application${count === 1 ? '' : 's'}.`;
    }
  }
  if (Object.keys(inUse).length) fail(409, 'POSITION_IN_USE', 'A position that has applications cannot be removed.', inUse);
  state.draft = normaliseCampaign(b);
  state.published = clone(state.draft);
  state.publishedAt = now();
  state.draftSavedAt = null;
  return [200, { campaign: draftCampaign() }];
});

route('POST', '/api/campaign/close', async (req) => {
  need(req, 'executive');
  if (state.phase !== 'open') fail(409, 'ALREADY_CLOSED', 'Applications are already closed.');
  state.phase = 'closed';
  return [200, { campaign: publicCampaign() }];
});

// --- schedule
route('GET', '/api/schedule', async (req) => {
  need(req, 'executive');
  return [200, { schedule: scheduleView() }];
});

route('POST', '/api/schedule/generate', async (req) => {
  need(req, 'executive');
  if (state.schedule.status === 'confirmed') CONFIRMED();
  const b = parseJson(await readBody(req));
  const d = {};
  const date = state.published.interviewDate;
  if (b.date !== date) d.date = `Interviews are on the campaign's interview date, ${date}.`;
  const okTime = (t) => isStr(t) && TIME.test(t) && toMin(t) >= 7 * 60 && toMin(t) <= 20 * 60;
  if (!okTime(b.windowStart)) d.windowStart = 'Enter a time between 07:00 and 20:00.';
  if (!okTime(b.windowEnd)) d.windowEnd = 'Enter a time between 07:00 and 20:00.';
  else if (okTime(b.windowStart) && toMin(b.windowEnd) <= toMin(b.windowStart)) d.windowEnd = 'The end must be later than the start.';
  if (![15, 20, 30].includes(b.duration)) d.duration = 'Choose 15, 20 or 30 minutes.';
  else if (!d.windowStart && !d.windowEnd && toMin(b.windowEnd) - toMin(b.windowStart) < b.duration) d.windowEnd = 'The window must be at least one interview long.';
  if (Object.keys(d).length) validation(d);
  const params = { date, windowStart: b.windowStart, windowEnd: b.windowEnd, duration: b.duration };
  state.setup.slotDuration = b.duration;
  state.schedule = { status: 'draft', parameters: params, rows: generate(params), savedAt: null, confirmedAt: null, hasUnsavedChanges: true };
  return [200, { schedule: scheduleView() }];
});

function draftRow(id) {
  if (state.schedule.status === 'none') fail(409, 'NO_DRAFT', 'Generate a draft first.');
  if (state.schedule.status === 'confirmed') CONFIRMED();
  const rows = storedRows();
  const row = rows.find((r) => r.applicationId === id);
  if (!row) fail(404, 'NOT_FOUND', `${id} is not in the schedule (only shortlisted applications are scheduled).`);
  return { rows, row };
}

route('PUT', '/api/schedule/rows/:applicationId', async (req, { applicationId: id }) => {
  need(req, 'executive');
  if (!state.applications.some((a) => a.id === id && a.status === 'shortlisted')) fail(404, 'NOT_FOUND', `${id} is not in the schedule (only shortlisted applications are scheduled).`);
  const { rows } = draftRow(id);
  const b = parseJson(await readBody(req));
  const a = appById(id);
  const p = state.schedule.parameters;
  const dur = p.duration;
  const title = positionOf(a.positionId)?.title ?? a.positionId;
  const d = {};
  let s = null;
  if (!isStr(b.start) || !TIME.test(b.start)) d.start = 'Enter a time as HH:MM.';
  else {
    s = toMin(b.start);
    if (s < toMin(p.windowStart) || s + dur > toMin(p.windowEnd)) d.start = `Choose a time between ${p.windowStart} and ${p.windowEnd}.`;
    else if (!within(appRanges(a), s, s + dur)) d.start = `${a.fullName} is available ${rangesText(appRanges(a))} only.`;
  }
  const iv = userById(b.interviewerId);
  const ivSetup = state.setup.interviewers.find((x) => x.id === b.interviewerId);
  if (!iv || iv.role !== 'interviewer') d.interviewerId = 'Choose an interviewer.';
  else if (!ivSetup || !ivSetup.positionIds.includes(a.positionId)) d.interviewerId = `${iv.name} does not interview for ${title}.`;
  else if (s !== null && !d.start && !within(ivSetup.availability, s, s + dur)) {
    d.interviewerId = ivSetup.availability.length ? `${iv.name} is available ${rangesText(ivSetup.availability)} only.` : `${iv.name} has no available time set.`;
  }
  if (!roomById(b.roomId)) d.roomId = 'Choose a room.';
  else if (!state.setup.roomIds.includes(b.roomId)) d.roomId = `${roomById(b.roomId).name} is not one of the campaign's rooms.`;
  if (Object.keys(d).length) validation(d);
  state.schedule.rows = rows.map((r) => (r.applicationId === id
    ? { applicationId: id, start: b.start, end: toTime(s + dur), interviewerId: b.interviewerId, roomId: b.roomId, unassignedReason: null }
    : r));
  state.schedule.hasUnsavedChanges = true;
  return [200, { schedule: scheduleView() }];
});

route('POST', '/api/schedule/rows/:applicationId/resolve', async (req, { applicationId: id }) => {
  need(req, 'executive');
  if (!state.applications.some((a) => a.id === id && a.status === 'shortlisted')) fail(404, 'NOT_FOUND', `${id} is not in the schedule (only shortlisted applications are scheduled).`);
  const { rows } = draftRow(id);
  const view = scheduleRows().find((r) => r.applicationId === id);
  if (view.status !== 'conflict') fail(409, 'NOT_IN_CONFLICT', `${id} is not in conflict. Use Edit to change it.`);
  const fit = firstFit(appById(id), state.schedule.parameters, busyOf(rows, id), { checkApplicant: true });
  if (fit.reason) fail(409, 'NO_FREE_SLOT', `No free time is left for ${id}: ${fit.reason}`);
  state.schedule.rows = rows.map((r) => (r.applicationId === id ? { applicationId: id, ...fit, unassignedReason: null } : r));
  state.schedule.hasUnsavedChanges = true;
  return [200, { schedule: scheduleView() }];
});

route('POST', '/api/schedule/save', async (req) => {
  need(req, 'executive');
  if (state.schedule.status === 'none') fail(409, 'NO_DRAFT', 'Generate a draft first.');
  if (state.schedule.status === 'confirmed') CONFIRMED();
  state.schedule.rows = storedRows();
  state.schedule.savedAt = now();
  state.schedule.hasUnsavedChanges = false;
  return [200, { schedule: scheduleView() }];
});

route('POST', '/api/schedule/confirm', async (req) => {
  need(req, 'executive');
  if (state.schedule.status === 'confirmed') CONFIRMED();
  if (state.schedule.status === 'none') fail(409, 'NO_DRAFT', 'Generate a draft first.');
  const d = {};
  if (state.phase === 'open') d.campaign = 'Applications are still open. Close applications first.';
  for (const a of state.applications) if (a.status === 'submitted') d[a.id] = 'Not reviewed yet: shortlist or reject it first.';
  for (const r of scheduleRows()) {
    if (r.status === 'unassigned') d[r.applicationId] = `Unassigned: ${r.reason}`;
    if (r.status === 'conflict') d[r.applicationId] = `Conflict: ${r.reason}`;
  }
  if (Object.keys(d).length) fail(409, 'SCHEDULE_NOT_READY', 'The schedule cannot be confirmed yet.', d);
  state.schedule.rows = storedRows();
  state.schedule.status = 'confirmed';
  state.schedule.confirmedAt = now();
  state.schedule.savedAt ||= state.schedule.confirmedAt;
  state.schedule.hasUnsavedChanges = false;
  state.phase = 'confirmed';
  for (const r of state.schedule.rows) {
    const a = appById(r.applicationId);
    const room = roomById(r.roomId)?.name;
    notify(a, 'interview', `Your interview for ${positionOf(a.positionId)?.title} (${a.id}) is confirmed: ${state.schedule.parameters.date}, ${r.start}–${r.end}, ${room}.`);
  }
  return [200, { schedule: scheduleView() }];
});

// --- interviews
route('GET', '/api/interviews', async (req) => {
  const u = need(req, 'executive', 'interviewer');
  const rows = sortRows(confirmedRows().filter((r) => u.role === 'executive' || r.interviewerId === u.id));
  return [200, { items: rows.map((r) => interviewView(r, u)) }];
});

function assignedRow(req, id) {
  const u = need(req, 'executive', 'interviewer');
  const row = confirmedRows().find((r) => r.applicationId === id);
  if (u.role === 'interviewer' && row && row.interviewerId !== u.id) forbidden();
  if (!row) fail(404, 'NOT_FOUND', `There is no interview for ${id}.`);
  return { u, row };
}

route('GET', '/api/interviews/:applicationId', async (req, { applicationId: id }) => {
  const { u, row } = assignedRow(req, id);
  return [200, { interview: interviewView(row, u, true) }];
});

route('POST', '/api/interviews/:applicationId/assessment', async (req, { applicationId: id }) => {
  need(req, 'interviewer');
  const { u, row } = assignedRow(req, id);
  if (row.interviewerId !== u.id) forbidden();
  if (state.assessments[id]) fail(409, 'ALREADY_ASSESSED', `${id} already has an assessment.`);
  const b = parseJson(await readBody(req));
  const d = {};
  if (!Number.isInteger(b.score) || b.score < 1 || b.score > 5) d.score = 'Give a score from 1 to 5.';
  if (!['pass', 'fail'].includes(b.recommendation)) d.recommendation = 'Choose pass or fail.';
  if (!isStr(b.comments) || !b.comments.trim() || b.comments.length > 1000) d.comments = 'Write your comments (at most 1000 characters).';
  if (Object.keys(d).length) validation(d);
  const as = { score: b.score, recommendation: b.recommendation, comments: b.comments.trim(), submittedAt: now() };
  state.assessments[id] = as;
  return [201, { assessment: { applicationId: id, interviewer: { id: u.id, name: u.name }, ...as } }];
});

// --- results
route('PUT', '/api/applications/:id/result', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (state.schedule.status !== 'confirmed') fail(409, 'SCHEDULE_NOT_CONFIRMED', 'Results can be recorded once the schedule is confirmed.');
  if (!confirmedRow(id)) fail(409, 'NOT_SCHEDULED', `${id} has no interview in the confirmed schedule.`);
  if (a.result?.publishedAt) fail(409, 'RESULT_PUBLISHED', `The result of ${id} is published and cannot change.`);
  const b = parseJson(await readBody(req));
  if (!['pass', 'fail'].includes(b.decision)) validation({ decision: 'Choose pass or fail.' });
  a.result = { decision: b.decision, publishedAt: null };
  return [200, { application: appDetail(a, u) }];
});

route('POST', '/api/applications/:id/result/publish', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (a.result?.publishedAt) fail(409, 'RESULT_PUBLISHED', `The result of ${id} is published and cannot change.`);
  if (!a.result) fail(409, 'NO_DECISION', `Record Pass or Fail for ${id} before publishing.`);
  a.result.publishedAt = now();
  const title = positionOf(a.positionId)?.title;
  notify(a, 'result', `The result of your application for ${title} (${a.id}) is published: ${a.result.decision === 'pass' ? 'passed' : 'not selected'}.`);
  return [200, { application: appDetail(a, u) }];
});

// --- notifications
route('GET', '/api/notifications', async (req) => {
  const u = need(req, 'applicant');
  const mine = state.notifications.filter((n) => n.userId === u.id).sort((x, y) => Number(y.id.slice(2)) - Number(x.id.slice(2)));
  return [200, { items: mine.map(notificationView) }];
});

route('POST', '/api/notifications/:id/read', async (req, { id }) => {
  const u = need(req, 'applicant');
  const n = state.notifications.find((x) => x.id === id);
  if (n && n.userId !== u.id) forbidden();
  if (!n) fail(404, 'NOT_FOUND', `There is no notification ${id}.`);
  n.read = true;
  return [200, { notification: notificationView(n) }];
});

// ------------------------------------------------------------------ server

/** empty mode: every list in an answer becomes [] */
const emptyLists = (v) => (Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, emptyLists(x)])) : v);
const errorBody = (code, message, details = {}) => ({ error: { code, message, details } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  let status = 500;
  let body = null;
  let headers = { 'Content-Type': 'application/json; charset=utf-8' };
  try {
    const isLogin = req.method === 'POST' && p === '/api/auth/login';
    if (MODE === 'error' && !isLogin) {
      req.resume();
      fail(500, 'SERVER_ERROR', 'The server failed (MOCK_MODE=error). Try again.');
    }
    const r = routes.find((x) => x.method === req.method && x.re.test(p));
    if (!r) {
      const pathExists = routes.some((x) => x.re.test(p));
      req.resume();
      fail(404, 'NOT_FOUND', pathExists ? `${req.method} is not allowed on ${p}.` : `There is no endpoint ${req.method} ${p}.`);
    }
    const m = r.re.exec(p);
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    const [st, b, h] = await r.handler(req, params);
    status = st;
    body = b;
    if (h) headers = h;
    if (MODE === 'empty' && !Buffer.isBuffer(body)) body = emptyLists(body);
  } catch (e) {
    if (e instanceof ApiError) {
      status = e.status;
      body = errorBody(e.code, e.message, e.details);
    } else {
      console.error(e);
      status = 500;
      body = errorBody('SERVER_ERROR', 'The server failed. Try again.');
    }
  }
  await sleep(DELAY);
  res.writeHead(status, headers);
  res.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
  console.log(`${req.method} ${p} ${status}`);
});

server.listen(PORT, () => {
  console.log(`ClubFlow mock on http://localhost:${PORT} (MOCK_MODE=${MODE})`);
});
