// Small helpers for checking request input. A route collects one message per
// field in `details` and throws validationError(details) when any is set, so a
// 400 answer names every field that needs attention, as the contract shows.

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The JSON body as a plain object; anything else (no body, an array, a string) is {}. */
export function bodyOf(req) {
  const b = req.body;
  return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
}

export const isString = (v) => typeof v === 'string';

/** A string of minLength…maxLength characters (after trimming when `trim`). */
export function isText(v, { min = 1, max = Infinity, trim = true } = {}) {
  if (!isString(v)) return false;
  const s = trim ? v.trim() : v;
  return s.length >= min && s.length <= max;
}

export const isEmail = (v) => isString(v) && v.length <= 254 && EMAIL.test(v);

/** Application ids are A01, A02, … */
export const isApplicationId = (v) => isString(v) && /^A\d{2,6}$/.test(v);
