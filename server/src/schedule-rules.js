// The rules of the interview schedule, as pure functions (no database, no HTTP),
// so each one can be read and tested on its own. docs/api/05-schedule.md says how.
//
//   planDraft   R5: which time, interviewer and room each shortlisted application gets
//   checkRows   R6: after any change, which rows overlap (same applicant, interviewer or room)
//   editProblems, findFreeTime   R6: what an edit may be, and where Resolve moves a row

export const WINDOW_FIRST = '07:00';
export const WINDOW_LAST = '20:00';
export const DURATIONS = [15, 20, 30];

/** 'HH:MM' as minutes since midnight. */
export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Minutes since midnight as 'HH:MM'. */
export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export const isClock = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;
const inside = (start, end, ranges) => ranges.some((r) => start >= r.start && end <= r.end);

/** The times of the window, from the earliest, in steps of the duration. */
export function candidateStarts(windowStart, windowEnd, duration) {
  const times = [];
  for (let t = toMin(windowStart); t + duration <= toMin(windowEnd); t += duration) times.push(t);
  return times;
}

/**
 * R5. Takes the shortlisted applications in id order. For each one it tries the
 * times of the window from the earliest and takes the first time at which
 *   1. the time is inside one of the slots the applicant chose,
 *   2. an interviewer of the application's position is available and not already
 *      given another interview at that time, and
 *   3. one of the campaign's rooms is not already used at that time.
 * Each application is placed on its own: the same applicant's other interviews are
 * not looked at here, checkRows finds that overlap afterwards. An application that
 * cannot be placed is `unassigned` with the reason, never rejected.
 *
 *   applications  [{ id, positionId, positionTitle, slots: [{start, end}] }]  (HH:MM)
 *   interviewers  [{ id, positionIds: [], availability: [{start, end}] }]
 *   roomIds       the campaign's rooms, in order
 *
 * Returns one entry per application: { applicationId, start, end, interviewerId,
 * roomId } or { applicationId, reason }.
 */
export function planDraft({ applications, interviewers, roomIds, windowStart, windowEnd, duration }) {
  const starts = candidateStarts(windowStart, windowEnd, duration);
  const placed = []; // { start, end (minutes), interviewerId, roomId }
  const out = [];

  for (const app of [...applications].sort((a, b) => a.id.localeCompare(b.id))) {
    const ofPosition = interviewers.filter((iv) => iv.positionIds.includes(app.positionId));
    const slots = app.slots.map((s) => ({ start: toMin(s.start), end: toMin(s.end) }));
    const free = (iv) => iv.availability.map((a) => ({ start: toMin(a.start), end: toMin(a.end) }));

    let chosen = null;
    let someInterviewerFree = false; // a time where the applicant and an interviewer are both available
    let someInterviewerUnbooked = false; // ... and that interviewer is not already booked

    for (const start of starts) {
      const end = start + duration;
      if (!inside(start, end, slots)) continue;
      for (const iv of ofPosition) {
        if (!inside(start, end, free(iv))) continue;
        someInterviewerFree = true;
        if (placed.some((p) => p.interviewerId === iv.id && overlaps(start, end, p.start, p.end))) continue;
        someInterviewerUnbooked = true;
        const roomId = roomIds.find((r) => !placed.some((p) => p.roomId === r && overlaps(start, end, p.start, p.end)));
        if (roomId === undefined) continue;
        chosen = { start, end, interviewerId: iv.id, roomId };
        break;
      }
      if (chosen) break;
    }

    if (chosen) {
      placed.push(chosen);
      out.push({ applicationId: app.id, start: toHHMM(chosen.start), end: toHHMM(chosen.end), interviewerId: chosen.interviewerId, roomId: chosen.roomId });
      continue;
    }

    let reason;
    if (!ofPosition.length) reason = `No interviewer is assigned to ${app.positionTitle}.`;
    else if (!someInterviewerFree) reason = `No time in the window when the applicant and a ${app.positionTitle} interviewer are both available.`;
    else if (!someInterviewerUnbooked) reason = `Every ${app.positionTitle} interviewer is already booked when the applicant is available.`;
    else reason = `No room is free at a time when the applicant and a ${app.positionTitle} interviewer are both available.`;
    out.push({ applicationId: app.id, reason });
  }
  return out;
}

const span = (r) => `${r.start}–${r.end}`;

/**
 * R6. Checks the whole draft again. A placed row overlapping another placed row of
 * the same applicant, interviewer or room is a `conflict`; the reason says what
 * overlaps and `conflictsWith` lists the other application ids. A row with no
 * overlap is `proposed`; a row with no time stays `unassigned` with its reason.
 *
 *   rows  [{ applicationId, applicantId, applicantName, start, end, interviewerId,
 *            interviewerName, roomId, roomName, reason }]  (start null = unassigned)
 *
 * Returns a Map from application id to { status, reason, conflictsWith }.
 */
export function checkRows(rows) {
  const result = new Map();
  const ordered = [...rows].sort((a, b) => a.applicationId.localeCompare(b.applicationId));

  for (const row of ordered) {
    if (row.start === null) {
      result.set(row.applicationId, { status: 'unassigned', reason: row.reason, conflictsWith: [] });
      continue;
    }
    const reasons = [];
    const others = new Set();
    for (const other of ordered) {
      if (other === row || other.start === null) continue;
      if (!overlaps(toMin(row.start), toMin(row.end), toMin(other.start), toMin(other.end))) continue;
      if (other.applicantId === row.applicantId) {
        reasons.push(`${row.applicantName} also has ${other.applicationId} at ${span(other)}.`);
        others.add(other.applicationId);
      }
      if (other.interviewerId === row.interviewerId) {
        reasons.push(`${row.interviewerName} also interviews ${other.applicationId} at ${span(other)}.`);
        others.add(other.applicationId);
      }
      if (other.roomId === row.roomId) {
        reasons.push(`${row.roomName} is also used for ${other.applicationId} at ${span(other)}.`);
        others.add(other.applicationId);
      }
    }
    result.set(
      row.applicationId,
      others.size
        ? { status: 'conflict', reason: reasons.join(' '), conflictsWith: [...others].sort() }
        : { status: 'proposed', reason: null, conflictsWith: [] },
    );
  }
  return result;
}

/** Ranges in minutes as '09:00–11:00, 13:00–14:00'; ranges that touch are joined. */
function describeRanges(ranges) {
  const sorted = ranges.map((r) => ({ start: toMin(r.start), end: toMin(r.end) })).sort((a, b) => a.start - b.start);
  const merged = [];
  for (const r of sorted) {
    const last = merged.at(-1);
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged.map((r) => `${toHHMM(r.start)}–${toHHMM(r.end)}`).join(', ');
}

/**
 * R6. What an edit may be (PUT /api/schedule/rows/:applicationId): the time is
 * inside the window and the whole interview fits inside a slot the applicant
 * chose; the interviewer is assigned to the position and free for the whole
 * interview; the room is one of the campaign's rooms. One message per field.
 * It does not look at the other rows: overlaps are not an error, checkRows
 * marks them Conflict.
 *
 *   ctx  { windowStart, windowEnd, duration, applicantName, positionId, positionTitle,
 *          slots: [{start, end}], interviewers: [{id, name, positionIds, availability}],
 *          roomIds (the campaign's), rooms: [{id, name}] (all) }
 */
export function editProblems(body, ctx) {
  const details = {};
  let start = null;

  if (!isClock(body.start)) {
    details.start = 'Choose a time as HH:MM.';
  } else {
    start = toMin(body.start);
    const end = start + ctx.duration;
    if (start < toMin(ctx.windowStart) || end > toMin(ctx.windowEnd)) {
      details.start = `Choose a time inside the window ${ctx.windowStart}–${ctx.windowEnd}.`;
    } else if (!inside(start, end, ctx.slots.map((s) => ({ start: toMin(s.start), end: toMin(s.end) })))) {
      details.start = `${ctx.applicantName} is available ${describeRanges(ctx.slots)} only.`;
    }
  }

  const iv = ctx.interviewers.find((i) => i.id === body.interviewerId);
  if (!iv) {
    details.interviewerId = 'Choose one of the interviewers.';
  } else if (!iv.positionIds.includes(ctx.positionId)) {
    details.interviewerId = `${iv.name} does not interview for ${ctx.positionTitle}.`;
  } else if (start !== null && !details.start) {
    const ranges = iv.availability.map((a) => ({ start: toMin(a.start), end: toMin(a.end) }));
    if (!inside(start, start + ctx.duration, ranges)) details.interviewerId = `${iv.name} is available ${describeRanges(iv.availability)} only.`;
  }

  if (!ctx.roomIds.includes(body.roomId)) {
    const known = ctx.rooms.find((r) => r.id === body.roomId);
    details.roomId = known ? `${known.name} is not one of the campaign's rooms.` : 'Choose one of the campaign\'s rooms.';
  }
  return details;
}

/**
 * R6. Where Resolve moves a row: the first time of the window (from the earliest, in
 * steps of the duration) with an interviewer of the position and a room that no
 * other row uses then, inside a slot the applicant chose, at which the applicant has
 * no other interview. Returns { start, end, interviewerId, roomId } or null.
 *
 *   others  the other rows of the draft that have a time:
 *           [{ applicantId, start, end, interviewerId, roomId }]
 */
export function findFreeTime({ applicantId, positionId, slots, others, interviewers, roomIds, windowStart, windowEnd, duration }) {
  const chosen = slots.map((s) => ({ start: toMin(s.start), end: toMin(s.end) }));
  const busy = others.map((o) => ({ ...o, start: toMin(o.start), end: toMin(o.end) }));
  for (const start of candidateStarts(windowStart, windowEnd, duration)) {
    const end = start + duration;
    if (!inside(start, end, chosen)) continue;
    if (busy.some((o) => o.applicantId === applicantId && overlaps(start, end, o.start, o.end))) continue;
    for (const iv of interviewers.filter((i) => i.positionIds.includes(positionId))) {
      const free = iv.availability.map((a) => ({ start: toMin(a.start), end: toMin(a.end) }));
      if (!inside(start, end, free)) continue;
      if (busy.some((o) => o.interviewerId === iv.id && overlaps(start, end, o.start, o.end))) continue;
      const roomId = roomIds.find((r) => !busy.some((o) => o.roomId === r && overlaps(start, end, o.start, o.end)));
      if (roomId !== undefined) return { start: toHHMM(start), end: toHHMM(end), interviewerId: iv.id, roomId };
    }
  }
  return null;
}
