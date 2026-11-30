// Dates as the API sends them, shown the same way on every screen.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-12-09' → '9 Dec 2026' */
export function formatDate(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}/.test(ymd)) return ymd || '—';
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** '2026-11-24T09:12:00+07:00' → '24 Nov 2026, 09:12' (the time as written by the API, UTC+7) */
export function formatMoment(iso) {
  if (!iso) return '—';
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(iso);
  return m ? `${formatDate(m[1])}, ${m[2]}` : iso;
}

export const countWords = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const PHASE_LABEL = {
  open: 'Open for applications',
  closed: 'Applications closed',
  confirmed: 'Interview schedule confirmed',
};

export const STATUS_LABEL = {
  submitted: 'Submitted',
  shortlisted: 'Shortlisted',
  rejected: 'Rejected',
  proposed: 'Proposed',
  unassigned: 'Unassigned',
  conflict: 'Conflict',
  draft: 'Draft',
  confirmed: 'Confirmed',
  none: 'Not generated',
};
