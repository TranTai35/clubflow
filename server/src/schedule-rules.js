// The rules of the interview schedule, as pure functions (no database, no HTTP),
// so each one can be read and tested on its own. docs/api/05-schedule.md says how.
//
//   planDraft   R5: which time, interviewer and room each shortlisted application gets
//   checkRows   R6: after any change, which rows overlap (same applicant, interviewer or room)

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
