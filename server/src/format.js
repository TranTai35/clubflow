// Values in the form the contract writes them (docs/api/README.md, "Bodies and formats").

const OFFSET_MS = 7 * 3600 * 1000; // Asia/Ho_Chi_Minh, UTC+07:00, no daylight saving

/** A TIMESTAMPTZ as ISO 8601 with the +07:00 offset: 2026-11-24T09:12:00+07:00. */
export function toMoment(value) {
  if (value === null || value === undefined) return null;
  const d = value instanceof Date ? value : new Date(value);
  return new Date(d.getTime() + OFFSET_MS).toISOString().replace(/\.\d{3}Z$/, '+07:00');
}
