// Checks the body of PUT /api/interview-setup (docs/api/02-setup.md): one message
// per field, in the key form the contract shows, e.g. "interviewers[0].positionIds".

import { DURATIONS, WINDOW_FIRST, WINDOW_LAST, isClock, toMin } from './schedule-rules.js';
import { isString } from './validate.js';

const MAX_RANGES = 10;
const onTheMark = (v) => isClock(v) && toMin(v) % 5 === 0 && toMin(v) >= toMin(WINDOW_FIRST) && toMin(v) <= toMin(WINDOW_LAST);

/**
 * `known` says what exists: { roomIds: all the club's rooms, interviewerIds: the
 * interviewer accounts, positionIds: the campaign's positions }.
 * Returns an object of messages, empty when the body is valid.
 */
export function checkSetup(body, known) {
  const details = {};

  if (!DURATIONS.includes(body.slotDuration)) details.slotDuration = 'Choose 15, 20 or 30 minutes.';

  if (!Array.isArray(body.roomIds) || body.roomIds.length === 0) details.roomIds = 'Choose at least one room.';
  else if (!body.roomIds.every((r) => isString(r) && known.roomIds.includes(r))) details.roomIds = "Choose rooms from the club's list.";
  else if (new Set(body.roomIds).size !== body.roomIds.length) details.roomIds = 'Choose each room once.';

  if (!Array.isArray(body.interviewers)) {
    details.interviewers = 'Send the list of interviewers.';
    return details;
  }
  const seen = new Set();
  body.interviewers.forEach((iv, i) => {
    const at = `interviewers[${i}]`;
    if (!iv || typeof iv !== 'object' || Array.isArray(iv)) {
      details[at] = 'Send an interviewer with an id, positions and availability.';
      return;
    }
    if (!isString(iv.id) || !known.interviewerIds.includes(iv.id)) details[`${at}.id`] = 'Choose an interviewer account.';
    else if (seen.has(iv.id)) details[`${at}.id`] = 'Each interviewer can appear once.';
    else seen.add(iv.id);

    if (!Array.isArray(iv.positionIds) || iv.positionIds.length === 0) details[`${at}.positionIds`] = 'Choose at least one position.';
    else if (!iv.positionIds.every((p) => isString(p) && known.positionIds.includes(p))) details[`${at}.positionIds`] = "Choose positions of the campaign.";

    if (!Array.isArray(iv.availability) || iv.availability.length > MAX_RANGES) {
      details[`${at}.availability`] = `Send 0 to ${MAX_RANGES} ranges.`;
      return;
    }
    const ranges = [];
    iv.availability.forEach((r, j) => {
      const key = `${at}.availability[${j}]`;
      const startOk = onTheMark(r?.start);
      const endOk = onTheMark(r?.end);
      const message = `Choose a time from ${WINDOW_FIRST} to ${WINDOW_LAST} on a 5-minute mark.`;
      if (!startOk) details[`${key}.start`] = message;
      if (!endOk) details[`${key}.end`] = message;
      if (!startOk || !endOk) return;
      if (toMin(r.end) <= toMin(r.start)) {
        details[`${key}.end`] = 'The end must be later than the start.';
        return;
      }
      if (ranges.some((o) => toMin(r.start) < toMin(o.end) && toMin(o.start) < toMin(r.end))) {
        details[`${key}.start`] = 'This range overlaps another one.';
        return;
      }
      ranges.push(r);
    });
  });
  return details;
}
