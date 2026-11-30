// Dates as the API sends them, shown the same way on every screen.

/** '2026-12-09' → '09/12/2026' (dd/mm/yyyy, as Vietnamese readers expect) */
export function formatDate(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}/.test(ymd)) return ymd || '—';
  const [y, m, d] = ymd.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** '2026-11-24T09:12:00+07:00' → '09:12, 24/11/2026' (the time as written by the API, UTC+7) */
export function formatMoment(iso) {
  if (!iso) return '—';
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(iso);
  return m ? `${m[2]}, ${formatDate(m[1])}` : iso;
}

export const countWords = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;

/** Vietnamese nouns have no plural form: '3 hồ sơ'. */
export const plural = (n, noun) => `${n} ${noun}`;

export const PHASE_LABEL = {
  open: 'Đang nhận hồ sơ',
  closed: 'Đã đóng nhận hồ sơ',
  confirmed: 'Đã chốt lịch phỏng vấn',
};

export const STATUS_LABEL = {
  submitted: 'Chờ duyệt',
  shortlisted: 'Đạt vòng hồ sơ',
  rejected: 'Không đạt',
  proposed: 'Đề xuất',
  unassigned: 'Chưa xếp',
  conflict: 'Xung đột',
  draft: 'Bản nháp',
  confirmed: 'Đã chốt',
  none: 'Chưa tạo',
};
