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
const validation = (details, message = 'Một số trường cần sửa.') => fail(400, 'VALIDATION_ERROR', message, details);
const forbidden = () => fail(403, 'FORBIDDEN', 'Vai trò của bạn không được làm việc này.');
const LOCKED = () => fail(409, 'CAMPAIGN_LOCKED', 'Lịch phỏng vấn đã chốt: chiến dịch chỉ còn xem được.');
const CONFIRMED = () => fail(409, 'SCHEDULE_CONFIRMED', 'Lịch phỏng vấn đã chốt, không thể thay đổi nữa.');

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
    position: { id: a.positionId, title: pos?.title ?? '(đã xoá)', department: pos?.department ?? '' },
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
    return { applicationId: a.id, start: null, end: null, interviewerId: null, roomId: null, unassignedReason: 'Đạt vòng hồ sơ sau khi lịch nháp được tạo. Dùng «+ Xếp lịch» hoặc tạo lại lịch.', app: a };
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
      if (o.app.applicantId === r.app.applicantId) { reasons.push(`${r.app.fullName} cũng có ${o.applicationId} lúc ${at}.`); hit = true; }
      if (o.interviewerId === r.interviewerId) { reasons.push(`${userById(r.interviewerId)?.name} cũng phỏng vấn ${o.applicationId} lúc ${at}.`); hit = true; }
      if (o.roomId === r.roomId) { reasons.push(`${roomById(r.roomId)?.name} cũng đã xếp cho ${o.applicationId} lúc ${at}.`); hit = true; }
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
const LABELS = { name: 'Tên chiến dịch', hostClub: 'Câu lạc bộ tổ chức', description: 'Mô tả', instructions: 'Hướng dẫn ứng tuyển' };

/** Returns { typeErrors, missing } for a campaign body. */
function checkCampaign(b) {
  const typeErrors = {};
  const missing = {};
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { typeErrors: { name: 'Gửi chiến dịch dưới dạng một JSON object.' }, missing };
  for (const [k, limit] of Object.entries(TEXT_LIMITS)) {
    const v = b[k] ?? '';
    if (!isStr(v) || v.length > limit) typeErrors[k] = `${LABELS[k]} tối đa ${limit} ký tự.`;
  }
  for (const k of ['opensOn', 'closesOn', 'interviewDate']) {
    const v = b[k] ?? '';
    if (!isStr(v) || (v !== '' && !isDate(v))) typeErrors[k] = 'Nhập ngày dạng YYYY-MM-DD.';
  }
  const deps = b.departments ?? [];
  if (!Array.isArray(deps) || deps.length > 10) typeErrors.departments = 'Tối đa 10 ban.';
  else {
    deps.forEach((d, i) => {
      const at = `departments[${i}]`;
      if (!d || typeof d !== 'object') { typeErrors[at] = 'Mỗi ban phải là một object.'; return; }
      if (d.id != null && !isStr(d.id)) typeErrors[`${at}.id`] = 'Mã phải là chuỗi hoặc null.';
      if (!isStr(d.name ?? '') || (d.name ?? '').length > 80) typeErrors[`${at}.name`] = 'Tên ban tối đa 80 ký tự.';
      const ps = d.positions ?? [];
      if (!Array.isArray(ps) || ps.length > 10) { typeErrors[`${at}.positions`] = 'Tối đa 10 vị trí.'; return; }
      ps.forEach((p, j) => {
        const pat = `${at}.positions[${j}]`;
        if (!p || typeof p !== 'object') { typeErrors[pat] = 'Mỗi vị trí phải là một object.'; return; }
        if (p.id != null && !isStr(p.id)) typeErrors[`${pat}.id`] = 'Mã phải là chuỗi hoặc null.';
        if (!isStr(p.title ?? '') || (p.title ?? '').length > 80) typeErrors[`${pat}.title`] = 'Tên vị trí tối đa 80 ký tự.';
        if (p.quota != null && !(Number.isInteger(p.quota) && p.quota >= 1 && p.quota <= 50)) typeErrors[`${pat}.quota`] = 'Nhập chỉ tiêu từ 1 đến 50.';
        for (const k of ['description', 'requirements']) {
          if (!isStr(p[k] ?? '') || (p[k] ?? '').length > 1000) typeErrors[`${pat}.${k}`] = `${k === 'description' ? 'Mô tả' : 'Yêu cầu'} tối đa 1000 ký tự.`;
        }
      });
    });
  }
  // what publishing needs
  const blank = (v) => !isStr(v) || !v.trim();
  const need = { name: 'Nhập tên chiến dịch.', hostClub: 'Nhập câu lạc bộ tổ chức.', description: 'Nhập mô tả.', opensOn: 'Nhập ngày mở nhận hồ sơ.', closesOn: 'Nhập hạn nộp hồ sơ.', interviewDate: 'Nhập ngày phỏng vấn.', instructions: 'Nhập hướng dẫn ứng tuyển.' };
  for (const [k, msg] of Object.entries(need)) if (blank(b[k])) missing[k] = msg;
  if (!typeErrors.opensOn && !typeErrors.closesOn && !missing.opensOn && !missing.closesOn && b.closesOn <= b.opensOn) missing.closesOn = 'Hạn nộp phải sau ngày mở nhận hồ sơ.';
  if (!typeErrors.closesOn && !typeErrors.interviewDate && !missing.closesOn && !missing.interviewDate && b.interviewDate <= b.closesOn) missing.interviewDate = 'Ngày phỏng vấn phải sau hạn nộp hồ sơ.';
  if (Array.isArray(deps)) {
    if (deps.length === 0) missing.departments = 'Thêm ít nhất một ban.';
    deps.forEach((d, i) => {
      if (!d || typeof d !== 'object') return;
      const at = `departments[${i}]`;
      if (blank(d.name)) missing[`${at}.name`] = 'Nhập tên ban.';
      const ps = Array.isArray(d.positions) ? d.positions : [];
      if (ps.length === 0) missing[`${at}.positions`] = 'Thêm ít nhất một vị trí.';
      ps.forEach((p, j) => {
        if (!p || typeof p !== 'object') return;
        const pat = `${at}.positions[${j}]`;
        if (blank(p.title)) missing[`${pat}.title`] = 'Nhập tên vị trí.';
        if (p.quota == null) missing[`${pat}.quota`] = 'Nhập chỉ tiêu từ 1 đến 50.';
        if (blank(p.description)) missing[`${pat}.description`] = 'Nhập mô tả vị trí.';
        if (blank(p.requirements)) missing[`${pat}.requirements`] = 'Nhập yêu cầu.';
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
  if (!ivs.length) return { reason: `Chưa có người phỏng vấn nào phụ trách ${title}.` };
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
  if (!shared) return { reason: `Không có giờ nào trong khung mà ứng viên và người phỏng vấn ${title} cùng rảnh.` };
  if (!ivFree) return { reason: `Mọi người phỏng vấn ${title} đều bận vào các giờ ứng viên rảnh.` };
  return { reason: `Không còn phòng trống vào giờ mà ứng viên và người phỏng vấn ${title} cùng rảnh.` };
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
      if (size > limit) { reject(new ApiError(400, 'VALIDATION_ERROR', 'Yêu cầu quá lớn.', {})); req.destroy(); return; }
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
    return fail(400, 'VALIDATION_ERROR', 'Nội dung gửi lên không phải JSON hợp lệ.', {});
  }
}

/** multipart/form-data → { fields: {name: [values]}, files: {name: {filename, type, data}} } */
function parseMultipart(buf, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) fail(400, 'VALIDATION_ERROR', 'Hãy gửi form dạng multipart/form-data.', {});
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
  if (!u) fail(401, 'UNAUTHENTICATED', 'Hãy đăng nhập để tiếp tục.');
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
  if (!isStr(b.email) || !EMAIL.test(b.email) || b.email.length > 254) details.email = 'Nhập địa chỉ e-mail.';
  if (!isStr(b.password) || !b.password || b.password.length > 100) details.password = 'Nhập mật khẩu.';
  if (Object.keys(details).length) validation(details);
  const u = users.find((x) => x.email.toLowerCase() === b.email.toLowerCase() && x.password === b.password);
  if (!u) fail(401, 'INVALID_CREDENTIALS', 'E-mail hoặc mật khẩu không đúng.');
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
  if (![15, 20, 30].includes(b.slotDuration)) d.slotDuration = 'Chọn 15, 20 hoặc 30 phút.';
  if (!Array.isArray(b.roomIds) || b.roomIds.length === 0) d.roomIds = 'Chọn ít nhất một phòng.';
  else if (b.roomIds.some((r) => !roomById(r)) || new Set(b.roomIds).size !== b.roomIds.length) d.roomIds = 'Chọn phòng trong danh sách, mỗi phòng một lần.';
  const positionIds = state.published.departments.flatMap((x) => x.positions.map((p) => p.id));
  const seen = new Set();
  if (!Array.isArray(b.interviewers)) d.interviewers = 'Gửi danh sách người phỏng vấn.';
  else {
    b.interviewers.forEach((iv, i) => {
      const at = `interviewers[${i}]`;
      if (!iv || typeof iv !== 'object') { d[at] = 'Mỗi người phỏng vấn phải là một object.'; return; }
      if (userById(iv.id)?.role !== 'interviewer') d[`${at}.id`] = 'Chọn một tài khoản người phỏng vấn.';
      else if (seen.has(iv.id)) d[`${at}.id`] = 'Người phỏng vấn này bị lặp lại.';
      seen.add(iv.id);
      if (!Array.isArray(iv.positionIds) || iv.positionIds.length === 0) d[`${at}.positionIds`] = 'Chọn ít nhất một vị trí.';
      else if (iv.positionIds.some((p) => !positionIds.includes(p))) d[`${at}.positionIds`] = 'Chọn vị trí thuộc chiến dịch này.';
      if (!Array.isArray(iv.availability) || iv.availability.length > 10) { d[`${at}.availability`] = 'Tối đa 10 khoảng giờ.'; return; }
      iv.availability.forEach((r, j) => {
        const rat = `${at}.availability[${j}]`;
        const okTime = (t) => isStr(t) && TIME.test(t) && toMin(t) >= 7 * 60 && toMin(t) <= 20 * 60 && toMin(t) % 5 === 0;
        if (!r || !okTime(r.start)) d[`${rat}.start`] = 'Nhập giờ trong khoảng 07:00–20:00.';
        if (!r || !okTime(r.end)) d[`${rat}.end`] = 'Nhập giờ trong khoảng 07:00–20:00.';
        else if (okTime(r.start) && toMin(r.end) <= toMin(r.start)) d[`${rat}.end`] = 'Giờ kết thúc phải sau giờ bắt đầu.';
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
  if (state.phase !== 'open') fail(409, 'CAMPAIGN_CLOSED', 'Chiến dịch đã đóng nhận hồ sơ.');
  const { fields, files } = parseMultipart(await readBody(req), req.headers['content-type']);
  const f = (k) => (fields[k]?.[0] ?? '').trim();
  const d = {};
  const pos = positionOf(f('positionId'));
  if (!pos) d.positionId = 'Chọn một vị trí của chiến dịch này.';
  if (f('fullName').length < 2 || f('fullName').length > 100) d.fullName = 'Nhập họ và tên.';
  if (!/^\d{8}$/.test(f('studentId'))) d.studentId = 'Nhập MSSV gồm 8 chữ số.';
  if (!EMAIL.test(f('email'))) d.email = 'Nhập địa chỉ e-mail.';
  if (!/^0\d{9}$/.test(f('phone'))) d.phone = 'Nhập số điện thoại 10 chữ số, bắt đầu bằng 0.';
  if (f('faculty').length < 2 || f('faculty').length > 100) d.faculty = 'Nhập khoa hoặc ngành học.';
  const statement = fields.statement?.[0] ?? '';
  const n = words(statement);
  if (n === 0) d.statement = 'Hãy viết thư động lực.';
  else if (n > 300) d.statement = `Thư động lực tối đa 300 từ (hiện có ${n} từ).`;
  const avail = (fields.availability ?? []).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);
  if (avail.length === 0) d.availability = 'Chọn ít nhất một khung giờ bạn có thể tham gia.';
  else if (avail.some((id) => !slotById(id))) d.availability = 'Chọn khung giờ trong danh sách của câu lạc bộ.';
  const cv = files.cv;
  if (!cv || !cv.data.length) d.cv = 'Đính kèm CV dạng PDF.';
  else if (cv.data.slice(0, 4).toString('latin1') !== '%PDF') d.cv = 'CV phải là tệp PDF.';
  else if (cv.data.length > 5 * 1024 * 1024) d.cv = 'CV tối đa 5 MB.';
  if (Object.keys(d).length) validation(d);
  const existing = state.applications.find((a) => a.applicantId === u.id && a.positionId === f('positionId'));
  if (existing) fail(409, 'DUPLICATE_APPLICATION', 'Bạn đã ứng tuyển vị trí này rồi.', { applicationId: existing.id });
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
  if (!a) fail(404, 'NOT_FOUND', `Không có hồ sơ ${id}.`);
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
  if (!a) fail(404, 'NOT_FOUND', `Không có hồ sơ ${id}.`);
  return [200, SAMPLE_CV, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${a.cv.fileName}"` }];
});

route('PATCH', '/api/applications/:id/status', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (state.phase === 'confirmed') LOCKED();
  const b = parseJson(await readBody(req));
  if (!['shortlisted', 'rejected'].includes(b.status)) validation({ status: 'Chọn shortlisted hoặc rejected.' });
  a.status = b.status;
  if (state.schedule.status === 'draft') state.schedule.hasUnsavedChanges = true;
  return [200, { application: appDetail(a, u) }];
});

route('PUT', '/api/applications/:id/note', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (state.phase === 'confirmed') LOCKED();
  const b = parseJson(await readBody(req));
  if (!isStr(b.note) || b.note.length > 1000) validation({ note: 'Ghi chú tối đa 1000 ký tự.' });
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
  if (Object.keys(typeErrors).length) validation({ ...typeErrors, ...missing }, 'Chưa thể công bố chiến dịch.');
  if (Object.keys(missing).length) {
    state.draft = normaliseCampaign(b);
    state.draftSavedAt = now();
    validation(missing, 'Chưa thể công bố chiến dịch.');
  }
  const kept = new Set(b.departments.flatMap((d) => d.positions.map((p) => p.id)).filter(Boolean));
  const inUse = {};
  for (const a of state.applications) {
    if (!kept.has(a.positionId)) {
      const pos = positionOf(a.positionId);
      const count = state.applications.filter((x) => x.positionId === a.positionId).length;
      inUse[a.positionId] = `${pos?.title ?? a.positionId} đã có ${count} hồ sơ.`;
    }
  }
  if (Object.keys(inUse).length) fail(409, 'POSITION_IN_USE', 'Không thể xoá vị trí đã có hồ sơ.', inUse);
  state.draft = normaliseCampaign(b);
  state.published = clone(state.draft);
  state.publishedAt = now();
  state.draftSavedAt = null;
  return [200, { campaign: draftCampaign() }];
});

route('POST', '/api/campaign/close', async (req) => {
  need(req, 'executive');
  if (state.phase !== 'open') fail(409, 'ALREADY_CLOSED', 'Chiến dịch đã đóng nhận hồ sơ từ trước.');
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
  if (b.date !== date) d.date = `Phỏng vấn diễn ra vào ngày phỏng vấn của chiến dịch, ${date}.`;
  const okTime = (t) => isStr(t) && TIME.test(t) && toMin(t) >= 7 * 60 && toMin(t) <= 20 * 60;
  if (!okTime(b.windowStart)) d.windowStart = 'Nhập giờ trong khoảng 07:00–20:00.';
  if (!okTime(b.windowEnd)) d.windowEnd = 'Nhập giờ trong khoảng 07:00–20:00.';
  else if (okTime(b.windowStart) && toMin(b.windowEnd) <= toMin(b.windowStart)) d.windowEnd = 'Giờ kết thúc phải sau giờ bắt đầu.';
  if (![15, 20, 30].includes(b.duration)) d.duration = 'Chọn 15, 20 hoặc 30 phút.';
  else if (!d.windowStart && !d.windowEnd && toMin(b.windowEnd) - toMin(b.windowStart) < b.duration) d.windowEnd = 'Khung giờ phải dài ít nhất bằng một buổi phỏng vấn.';
  if (Object.keys(d).length) validation(d);
  const params = { date, windowStart: b.windowStart, windowEnd: b.windowEnd, duration: b.duration };
  state.setup.slotDuration = b.duration;
  state.schedule = { status: 'draft', parameters: params, rows: generate(params), savedAt: null, confirmedAt: null, hasUnsavedChanges: true };
  return [200, { schedule: scheduleView() }];
});

function draftRow(id) {
  if (state.schedule.status === 'none') fail(409, 'NO_DRAFT', 'Hãy tạo lịch nháp trước.');
  if (state.schedule.status === 'confirmed') CONFIRMED();
  const rows = storedRows();
  const row = rows.find((r) => r.applicationId === id);
  if (!row) fail(404, 'NOT_FOUND', `${id} không có trong lịch (chỉ hồ sơ đạt vòng hồ sơ mới được xếp lịch).`);
  return { rows, row };
}

route('PUT', '/api/schedule/rows/:applicationId', async (req, { applicationId: id }) => {
  need(req, 'executive');
  if (!state.applications.some((a) => a.id === id && a.status === 'shortlisted')) fail(404, 'NOT_FOUND', `${id} không có trong lịch (chỉ hồ sơ đạt vòng hồ sơ mới được xếp lịch).`);
  const { rows } = draftRow(id);
  const b = parseJson(await readBody(req));
  const a = appById(id);
  const p = state.schedule.parameters;
  const dur = p.duration;
  const title = positionOf(a.positionId)?.title ?? a.positionId;
  const d = {};
  let s = null;
  if (!isStr(b.start) || !TIME.test(b.start)) d.start = 'Nhập giờ dạng HH:MM.';
  else {
    s = toMin(b.start);
    if (s < toMin(p.windowStart) || s + dur > toMin(p.windowEnd)) d.start = `Chọn giờ trong khoảng ${p.windowStart}–${p.windowEnd}.`;
    else if (!within(appRanges(a), s, s + dur)) d.start = `${a.fullName} chỉ rảnh ${rangesText(appRanges(a))}.`;
  }
  const iv = userById(b.interviewerId);
  const ivSetup = state.setup.interviewers.find((x) => x.id === b.interviewerId);
  if (!iv || iv.role !== 'interviewer') d.interviewerId = 'Chọn người phỏng vấn.';
  else if (!ivSetup || !ivSetup.positionIds.includes(a.positionId)) d.interviewerId = `${iv.name} không phụ trách phỏng vấn ${title}.`;
  else if (s !== null && !d.start && !within(ivSetup.availability, s, s + dur)) {
    d.interviewerId = ivSetup.availability.length ? `${iv.name} chỉ rảnh ${rangesText(ivSetup.availability)}.` : `${iv.name} chưa có giờ rảnh.`;
  }
  if (!roomById(b.roomId)) d.roomId = 'Chọn phòng.';
  else if (!state.setup.roomIds.includes(b.roomId)) d.roomId = `${roomById(b.roomId).name} không thuộc các phòng của chiến dịch.`;
  if (Object.keys(d).length) validation(d);
  state.schedule.rows = rows.map((r) => (r.applicationId === id
    ? { applicationId: id, start: b.start, end: toTime(s + dur), interviewerId: b.interviewerId, roomId: b.roomId, unassignedReason: null }
    : r));
  state.schedule.hasUnsavedChanges = true;
  return [200, { schedule: scheduleView() }];
});

route('POST', '/api/schedule/rows/:applicationId/resolve', async (req, { applicationId: id }) => {
  need(req, 'executive');
  if (!state.applications.some((a) => a.id === id && a.status === 'shortlisted')) fail(404, 'NOT_FOUND', `${id} không có trong lịch (chỉ hồ sơ đạt vòng hồ sơ mới được xếp lịch).`);
  const { rows } = draftRow(id);
  const view = scheduleRows().find((r) => r.applicationId === id);
  if (view.status !== 'conflict') fail(409, 'NOT_IN_CONFLICT', `${id} không bị xung đột. Dùng «Sửa» để thay đổi.`);
  const fit = firstFit(appById(id), state.schedule.parameters, busyOf(rows, id), { checkApplicant: true });
  if (fit.reason) fail(409, 'NO_FREE_SLOT', `Không còn giờ trống cho ${id}: ${fit.reason}`);
  state.schedule.rows = rows.map((r) => (r.applicationId === id ? { applicationId: id, ...fit, unassignedReason: null } : r));
  state.schedule.hasUnsavedChanges = true;
  return [200, { schedule: scheduleView() }];
});

route('POST', '/api/schedule/save', async (req) => {
  need(req, 'executive');
  if (state.schedule.status === 'none') fail(409, 'NO_DRAFT', 'Hãy tạo lịch nháp trước.');
  if (state.schedule.status === 'confirmed') CONFIRMED();
  state.schedule.rows = storedRows();
  state.schedule.savedAt = now();
  state.schedule.hasUnsavedChanges = false;
  return [200, { schedule: scheduleView() }];
});

route('POST', '/api/schedule/confirm', async (req) => {
  need(req, 'executive');
  if (state.schedule.status === 'confirmed') CONFIRMED();
  if (state.schedule.status === 'none') fail(409, 'NO_DRAFT', 'Hãy tạo lịch nháp trước.');
  const d = {};
  if (state.phase === 'open') d.campaign = 'Chiến dịch vẫn đang nhận hồ sơ. Hãy đóng nhận hồ sơ trước.';
  for (const a of state.applications) if (a.status === 'submitted') d[a.id] = 'Chưa duyệt: hãy cho đạt hoặc loại hồ sơ này trước.';
  for (const r of scheduleRows()) {
    if (r.status === 'unassigned') d[r.applicationId] = `Chưa xếp: ${r.reason}`;
    if (r.status === 'conflict') d[r.applicationId] = `Xung đột: ${r.reason}`;
  }
  if (Object.keys(d).length) fail(409, 'SCHEDULE_NOT_READY', 'Chưa thể chốt lịch.', d);
  state.schedule.rows = storedRows();
  state.schedule.status = 'confirmed';
  state.schedule.confirmedAt = now();
  state.schedule.savedAt ||= state.schedule.confirmedAt;
  state.schedule.hasUnsavedChanges = false;
  state.phase = 'confirmed';
  for (const r of state.schedule.rows) {
    const a = appById(r.applicationId);
    const room = roomById(r.roomId)?.name;
    notify(a, 'interview', `Lịch phỏng vấn ${positionOf(a.positionId)?.title} (${a.id}) đã chốt: ${state.schedule.parameters.date.split('-').reverse().join('/')}, ${r.start}–${r.end}, ${room}.`);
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
  if (!row) fail(404, 'NOT_FOUND', `Không có buổi phỏng vấn nào cho ${id}.`);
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
  if (state.assessments[id]) fail(409, 'ALREADY_ASSESSED', `${id} đã có bản đánh giá.`);
  const b = parseJson(await readBody(req));
  const d = {};
  if (!Number.isInteger(b.score) || b.score < 1 || b.score > 5) d.score = 'Cho điểm từ 1 đến 5.';
  if (!['pass', 'fail'].includes(b.recommendation)) d.recommendation = 'Chọn Đạt hoặc Không đạt.';
  if (!isStr(b.comments) || !b.comments.trim() || b.comments.length > 1000) d.comments = 'Viết nhận xét (tối đa 1000 ký tự).';
  if (Object.keys(d).length) validation(d);
  const as = { score: b.score, recommendation: b.recommendation, comments: b.comments.trim(), submittedAt: now() };
  state.assessments[id] = as;
  return [201, { assessment: { applicationId: id, interviewer: { id: u.id, name: u.name }, ...as } }];
});

// --- results
route('PUT', '/api/applications/:id/result', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (state.schedule.status !== 'confirmed') fail(409, 'SCHEDULE_NOT_CONFIRMED', 'Chỉ ghi nhận kết quả sau khi lịch đã chốt.');
  if (!confirmedRow(id)) fail(409, 'NOT_SCHEDULED', `${id} không có buổi phỏng vấn nào trong lịch đã chốt.`);
  if (a.result?.publishedAt) fail(409, 'RESULT_PUBLISHED', `Kết quả của ${id} đã công bố, không thể thay đổi.`);
  const b = parseJson(await readBody(req));
  if (!['pass', 'fail'].includes(b.decision)) validation({ decision: 'Chọn Đạt hoặc Không đạt.' });
  a.result = { decision: b.decision, publishedAt: null };
  return [200, { application: appDetail(a, u) }];
});

route('POST', '/api/applications/:id/result/publish', async (req, { id }) => {
  const { u, a } = ownApp(req, id, 'executive');
  if (a.result?.publishedAt) fail(409, 'RESULT_PUBLISHED', `Kết quả của ${id} đã công bố, không thể thay đổi.`);
  if (!a.result) fail(409, 'NO_DECISION', `Hãy ghi nhận Đạt hoặc Không đạt cho ${id} trước khi công bố.`);
  a.result.publishedAt = now();
  const title = positionOf(a.positionId)?.title;
  notify(a, 'result', `Kết quả hồ sơ ${title} (${a.id}) đã được công bố: ${a.result.decision === 'pass' ? 'đạt' : 'chưa được chọn'}.`);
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
  if (!n) fail(404, 'NOT_FOUND', `Không có thông báo ${id}.`);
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
      fail(500, 'SERVER_ERROR', 'Máy chủ gặp lỗi (MOCK_MODE=error). Hãy thử lại.');
    }
    const r = routes.find((x) => x.method === req.method && x.re.test(p));
    if (!r) {
      const pathExists = routes.some((x) => x.re.test(p));
      req.resume();
      fail(404, 'NOT_FOUND', pathExists ? `Không hỗ trợ ${req.method} cho ${p}.` : `Không có endpoint ${req.method} ${p}.`);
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
      body = errorBody('SERVER_ERROR', 'Máy chủ gặp lỗi. Hãy thử lại.');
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
