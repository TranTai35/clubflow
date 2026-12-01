import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, PHASE_LABEL, plural, STATUS_LABEL } from '../../lib/format.js';
import { downloadText, toCsv } from '../../lib/csv.js';
import { focusFirstError, hasErrors, TIME, toMin, toTime } from '../../lib/validate.js';
import { Field, FormMessage } from '../../components/Field.jsx';
import { Badge, Empty, Loadable } from '../../components/State.jsx';

// C8 — generate and adjust the draft; C9 — approve and confirm it
// (docs/api/05-schedule.md). Every count is computed from the rows the API returns.
export default function Scheduling() {
  useTitle('Interview scheduling');
  const schedule = useResource('/api/schedule');
  const setup = useResource('/api/interview-setup');
  const rooms = useResource('/api/rooms');
  const campaign = useResource('/api/campaign/draft');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Executive · Step 4</p>
        <h1>Interview scheduling</h1>
        <p className="lead">
          Only shortlisted applications are scheduled. Generate a draft, fix every Unassigned and
          Conflict row, save, then approve and confirm.
        </p>
      </header>
      <Loadable res={[schedule, setup, rooms, campaign]} what="the interview schedule">
        {(s, st, r, c) => (
          <Board
            schedule={s.schedule}
            setSchedule={(next) => schedule.setData({ schedule: next })}
            setup={st.setup}
            rooms={r.items}
            campaign={c.campaign}
            setPhase={(phase) => campaign.setData((d) => ({ campaign: { ...d.campaign, phase } }))}
          />
        )}
      </Loadable>
    </div>
  );
}

function defaultWindow(setup) {
  const ranges = setup.interviewers.flatMap((i) => i.availability);
  if (!ranges.length) return { windowStart: '', windowEnd: '' };
  return {
    windowStart: toTime(Math.min(...ranges.map((r) => toMin(r.start)))),
    windowEnd: toTime(Math.max(...ranges.map((r) => toMin(r.end)))),
  };
}

function validateParams(v) {
  const e = {};
  if (!v.date) e.date = 'Choose the interview date.';
  if (!TIME.test(v.windowStart)) e.windowStart = 'Enter a time between 07:00 and 20:00.';
  if (!TIME.test(v.windowEnd)) e.windowEnd = 'Enter a time between 07:00 and 20:00.';
  else if (!e.windowStart && toMin(v.windowEnd) <= toMin(v.windowStart))
    e.windowEnd = 'The end must be later than the start.';
  else if (!e.windowStart && toMin(v.windowEnd) - toMin(v.windowStart) < Number(v.duration))
    e.windowEnd = 'The window must be at least one interview long.';
  if (!['15', '20', '30'].includes(v.duration)) e.duration = 'Choose 15, 20 or 30 minutes.';
  return e;
}

function Board({ schedule, setSchedule: storeSchedule, setup, rooms, campaign, setPhase }) {
  const request = useRequest();
  const action = useAction();
  const confirmed = schedule.status === 'confirmed';
  const rows = schedule.rows;
  const counts = useMemo(
    () => ({
      total: rows.length,
      proposed: rows.filter((r) => r.status === 'proposed').length,
      unassigned: rows.filter((r) => r.status === 'unassigned').length,
      conflict: rows.filter((r) => r.status === 'conflict').length,
    }),
    [rows],
  );

  const [params, setParams] = useState(() => ({
    date: schedule.parameters?.date || setup.interviewDate || '',
    ...(schedule.parameters
      ? { windowStart: schedule.parameters.windowStart, windowEnd: schedule.parameters.windowEnd }
      : defaultWindow(setup)),
    duration: String(schedule.parameters?.duration || setup.slotDuration || ''),
  }));
  const [paramErrors, setParamErrors] = useState({});
  const [paramsTried, setParamsTried] = useState(false);
  const [message, setMessage] = useState(null);
  const [blockers, setBlockers] = useState(null); // details of a refused confirmation
  const [editing, setEditing] = useState(null); // applicationId
  const editRef = useRef(null);
  // any new answer from the API replaces the draft on screen; an old refusal no longer applies
  const setSchedule = (next) => {
    storeSchedule(next);
    setBlockers(null);
  };

  const changeParam = (k) => (e) => {
    const next = { ...params, [k]: e.target.value };
    setParams(next);
    if (paramsTried) setParamErrors(validateParams(next));
  };

  const call = async (fn, success) => {
    if (action.busy) return;
    setMessage(null);
    await action
      .run(async () => {
        try {
          const data = await fn();
          if (data?.schedule) setSchedule(data.schedule);
          if (success)
            setMessage({
              kind: 'success',
              text: typeof success === 'function' ? success(data) : success,
            });
          return data;
        } catch (e) {
          setMessage({ kind: 'error', text: e.message });
          throw e;
        }
      })
      .catch(() => {});
  };

  const generate = async (e) => {
    e.preventDefault();
    setParamsTried(true);
    const errs = validateParams(params);
    setParamErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    if (action.busy) return;
    setMessage(null);
    setBlockers(null);
    setEditing(null);
    await action.run(async () => {
      try {
        const data = await request('/api/schedule/generate', {
          method: 'POST',
          body: { ...params, duration: Number(params.duration) },
        });
        setSchedule(data.schedule);
        const r = data.schedule.rows;
        setMessage({
          kind: 'success',
          text: `Draft generated: ${plural(r.length, 'row')} — ${r.filter((x) => x.status === 'proposed').length} proposed, ${r.filter((x) => x.status === 'unassigned').length} unassigned, ${r.filter((x) => x.status === 'conflict').length} in conflict.`,
        });
      } catch (ex) {
        if (ex.status === 400) {
          setParamErrors(ex.details);
          focusFirstError(ex.details);
        }
        setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  const resolve = (id) =>
    call(
      () => request(`/api/schedule/rows/${id}/resolve`, { method: 'POST' }),
      (d) => {
        const row = d.schedule.rows.find((x) => x.applicationId === id);
        return `${id} moved to ${row.start}–${row.end} with ${row.interviewer?.name} in ${row.room?.name}.`;
      },
    );
  const save = () =>
    call(
      () => request('/api/schedule/save', { method: 'POST' }),
      (d) => `Draft saved ${formatMoment(d.schedule.savedAt)}.`,
    );
  const closeApplications = () =>
    call(async () => {
      const { campaign: c } = await request('/api/campaign/close', { method: 'POST' });
      setPhase(c.phase);
      return null;
    }, 'Applications are closed.');

  const confirm = async () => {
    if (action.busy) return;
    setMessage(null);
    setBlockers(null);
    await action.run(async () => {
      try {
        const data = await request('/api/schedule/confirm', { method: 'POST' });
        setSchedule(data.schedule);
        setPhase('confirmed');
        setEditing(null);
        setMessage({
          kind: 'success',
          text: 'The schedule is confirmed. Applicants and interviewers can now see their interviews.',
        });
      } catch (e) {
        if (e.code === 'SCHEDULE_NOT_READY') setBlockers(e.details);
        setMessage({ kind: 'error', text: e.message });
      }
    });
  };

  const exportCsv = () => {
    const csv = toCsv(rows, [
      { label: 'Application', value: (r) => r.applicationId },
      { label: 'Applicant', value: (r) => r.applicant.name },
      { label: 'Position', value: (r) => r.position.title },
      { label: 'Date', value: () => schedule.parameters?.date },
      { label: 'Start', value: (r) => r.start },
      { label: 'End', value: (r) => r.end },
      { label: 'Interviewer', value: (r) => r.interviewer?.name },
      { label: 'Room', value: (r) => r.room?.name },
      { label: 'Status', value: (r) => STATUS_LABEL[r.status] },
      { label: 'Reason', value: (r) => r.reason },
    ]);
    downloadText(`clubflow-schedule-${schedule.status}.csv`, csv);
  };

  const startEdit = (id) => {
    setEditing(id);
    requestAnimationFrame(() => editRef.current?.focus());
  };

  return (
    <>
      <section className="panel status-bar" aria-labelledby="sched-status">
        <h2 id="sched-status">
          Schedule status: <Badge status={schedule.status}>{STATUS_LABEL[schedule.status]}</Badge>
        </h2>
        <p>
          Campaign: {campaign.name} ·{' '}
          <span className={`phase phase-${campaign.phase}`}>{PHASE_LABEL[campaign.phase]}</span> ·
          interview day {formatDate(campaign.interviewDate)}.
        </p>
        {confirmed ? (
          <p className="notice">
            Confirmed {formatMoment(schedule.confirmedAt)}. The campaign, the applications and this
            schedule are read-only: editing and regeneration are disabled.
          </p>
        ) : schedule.status === 'draft' ? (
          <p>
            {schedule.hasUnsavedChanges
              ? 'The draft has unsaved changes.'
              : `Draft saved ${formatMoment(schedule.savedAt)}.`}
          </p>
        ) : null}
      </section>

      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>

      <section className="panel" aria-labelledby="params-title">
        <h2 id="params-title">Generate a draft</h2>
        <form className="form" onSubmit={generate} noValidate>
          <fieldset className="plain" disabled={confirmed}>
            <legend className="visually-hidden">Scheduling parameters</legend>
            <div className="fields four">
              <Field
                id="p-date"
                name="date"
                label="Interview date"
                type="date"
                value={params.date}
                onChange={changeParam('date')}
                error={paramErrors.date}
              />
              <Field
                id="p-start"
                name="windowStart"
                label="Window from"
                type="time"
                step="300"
                value={params.windowStart}
                onChange={changeParam('windowStart')}
                error={paramErrors.windowStart}
              />
              <Field
                id="p-end"
                name="windowEnd"
                label="Window to"
                type="time"
                step="300"
                value={params.windowEnd}
                onChange={changeParam('windowEnd')}
                error={paramErrors.windowEnd}
              />
              <Field
                id="p-duration"
                name="duration"
                label="Interview duration"
                as="select"
                value={params.duration}
                onChange={changeParam('duration')}
                error={paramErrors.duration}
              >
                <option value="">Choose</option>
                <option value="15">15 minutes</option>
                <option value="20">20 minutes</option>
                <option value="30">30 minutes</option>
              </Field>
            </div>
            <div className="actions">
              <button type="submit" className="primary" disabled={confirmed || action.busy}>
                {schedule.status === 'none' ? 'Generate draft' : 'Regenerate draft'}
              </button>
            </div>
            {schedule.status === 'draft' ? (
              <p className="muted">
                Generating again replaces the current draft, including manual changes.
              </p>
            ) : null}
          </fieldset>
        </form>
      </section>

      {schedule.status === 'none' ? (
        <Empty>
          <p>
            No draft yet. Choose the date, the time window and the duration, then generate a draft.
          </p>
        </Empty>
      ) : (
        <section className="panel" aria-labelledby="draft-title">
          <h2 id="draft-title">{confirmed ? 'Confirmed schedule' : 'Draft schedule'}</h2>
          <ul className="stats" aria-label="Rows by status">
            <li>
              <span className="stat-value">{counts.total}</span>{' '}
              {counts.total === 1 ? 'application' : 'applications'}
            </li>
            <li>
              <span className="stat-value">{counts.proposed}</span> proposed
            </li>
            <li>
              <span className="stat-value">{counts.unassigned}</span> unassigned
            </li>
            <li>
              <span className="stat-value">{counts.conflict}</span> in conflict
            </li>
          </ul>

          {counts.conflict > 0 ? (
            <div className="notice warning">
              <h3>Scheduling conflicts</h3>
              <ul>
                {rows
                  .filter((r) => r.status === 'conflict')
                  .map((r) => (
                    <li key={r.applicationId}>
                      <strong>{r.applicationId}</strong>: {r.reason}
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}

          {editing ? (
            <RowEditor
              key={editing}
              headingRef={editRef}
              row={rows.find((r) => r.applicationId === editing)}
              schedule={schedule}
              setup={setup}
              rooms={rooms}
              onDone={(next, text) => {
                setSchedule(next);
                setEditing(null);
                setMessage({ kind: 'success', text });
              }}
              onCancel={() => setEditing(null)}
            />
          ) : null}

          {rows.length === 0 ? (
            <Empty>
              <p>The draft has no rows: no application is shortlisted.</p>
            </Empty>
          ) : (
            <div className="table-wrap" role="region" aria-labelledby="draft-title" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Application</th>
                    <th scope="col">Position</th>
                    <th scope="col">Time</th>
                    <th scope="col">Interviewer</th>
                    <th scope="col">Room</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.applicationId} className={`row-${r.status}`}>
                      <td>
                        <strong>{r.applicationId}</strong>
                        <span className="block">{r.applicant.name}</span>
                      </td>
                      <td>{r.position.title}</td>
                      <td>{r.start ? `${r.start}–${r.end}` : '—'}</td>
                      <td>{r.interviewer?.name ?? '—'}</td>
                      <td>{r.room?.name ?? '—'}</td>
                      <td>
                        <Badge status={r.status}>{STATUS_LABEL[r.status]}</Badge>
                        {r.reason ? <span className="block reason">{r.reason}</span> : null}
                      </td>
                      <td className="row-actions">
                        {confirmed ? null : r.status === 'unassigned' ? (
                          <button
                            type="button"
                            className="small"
                            onClick={() => startEdit(r.applicationId)}
                            disabled={action.busy}
                          >
                            + Assign Slot
                            <span className="visually-hidden"> for {r.applicationId}</span>
                          </button>
                        ) : (
                          <>
                            {r.status === 'conflict' ? (
                              <button
                                type="button"
                                className="small warning"
                                onClick={() => resolve(r.applicationId)}
                                disabled={action.busy}
                              >
                                Resolve<span className="visually-hidden"> {r.applicationId}</span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="small"
                              onClick={() => startEdit(r.applicationId)}
                              disabled={action.busy}
                            >
                              Edit<span className="visually-hidden"> {r.applicationId}</span>
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="actions">
            {!confirmed ? (
              <button type="button" onClick={save} disabled={action.busy}>
                Save Changes
              </button>
            ) : null}
            <button type="button" onClick={exportCsv} disabled={rows.length === 0}>
              Export Timetable
            </button>
          </div>
        </section>
      )}

      {schedule.status === 'draft' ? (
        <section className="panel" aria-labelledby="confirm-title">
          <h2 id="confirm-title">Approve and confirm</h2>
          <p>
            Confirming makes the campaign, the applications and the schedule read-only, and shows
            each applicant and interviewer their interviews.
          </p>
          <ul className="checklist">
            <li className={campaign.phase === 'open' ? 'todo' : 'done'}>
              Applications closed:{' '}
              {campaign.phase === 'open' ? 'no — applications are still open.' : 'yes.'}
              {campaign.phase === 'open' ? (
                <button
                  type="button"
                  className="small"
                  onClick={closeApplications}
                  disabled={action.busy}
                >
                  Close applications
                </button>
              ) : null}
            </li>
            <li className={counts.unassigned ? 'todo' : 'done'}>
              Unassigned applications: {counts.unassigned}.
            </li>
            <li className={counts.conflict ? 'todo' : 'done'}>
              Applications in conflict: {counts.conflict}.
            </li>
            <li className="done">
              Proposed interviews: {counts.proposed} of {counts.total}.
            </li>
          </ul>
          {blockers ? (
            <div className="form-message error" role="alert">
              <p>
                <strong>Confirmation refused.</strong> Fix these first:
              </p>
              <ul>
                {Object.entries(blockers).map(([k, v]) => (
                  <li key={k}>
                    <strong>{k === 'campaign' ? 'Campaign' : k}</strong>: {v}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="actions">
            <button type="button" className="primary" onClick={confirm} disabled={action.busy}>
              Approve &amp; Confirm Schedule
            </button>
          </div>
        </section>
      ) : null}

      {confirmed ? (
        <p>
          <Link className="button-link" to="/executive/results">
            Go to interview results
          </Link>
        </p>
      ) : null}
    </>
  );
}

function RowEditor({ row, schedule, setup, rooms, onDone, onCancel, headingRef }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const p = schedule.parameters;
  const qualified = setup.interviewers.filter((i) => i.positionIds.includes(row.position.id));
  const campaignRooms = rooms.filter((r) => setup.roomIds.includes(r.id));
  const times = [];
  for (let t = toMin(p.windowStart); t + p.duration <= toMin(p.windowEnd); t += p.duration)
    times.push(toTime(t));
  if (row.start && !times.includes(row.start)) times.unshift(row.start);

  const [values, setValues] = useState({
    start: row.start || '',
    interviewerId: row.interviewer?.id || (qualified.length === 1 ? qualified[0].id : ''),
    roomId: row.room?.id || '',
  });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');
  const check = (v) => {
    const e = {};
    if (!v.start) e.start = 'Choose a start time.';
    if (!v.interviewerId) e.interviewerId = 'Choose an interviewer.';
    if (!v.roomId) e.roomId = 'Choose a room.';
    return e;
  };
  const change = (k) => (e) => {
    const next = { ...values, [k]: e.target.value };
    setValues(next);
    if (tried) setErrors(check(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFormError('');
    const errs = check(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    await run(async () => {
      try {
        const { schedule: next } = await request(`/api/schedule/rows/${row.applicationId}`, {
          method: 'PUT',
          body: values,
        });
        const r = next.rows.find((x) => x.applicationId === row.applicationId);
        onDone(
          next,
          r.status === 'conflict'
            ? `${row.applicationId} saved, but it is in conflict: ${r.reason}`
            : `${row.applicationId} is now ${r.start}–${r.end} with ${r.interviewer?.name} in ${r.room?.name}.`,
        );
      } catch (ex) {
        if (ex.status === 400) {
          setErrors(ex.details);
          focusFirstError(ex.details);
        }
        setFormError(ex.message);
      }
    });
  };

  return (
    <form className="row-editor" onSubmit={onSubmit} noValidate aria-labelledby="edit-title">
      <h3 id="edit-title" ref={headingRef} tabIndex={-1}>
        {row.status === 'unassigned' ? 'Assign a slot to' : 'Edit'} {row.applicationId} ·{' '}
        {row.applicant.name} · {row.position.title}
      </h3>
      {row.reason ? <p className="muted">Now: {row.reason}</p> : null}
      <FormMessage>{formError}</FormMessage>
      <div className="fields three">
        <Field
          id="e-start"
          name="start"
          label={`Start (${p.duration} minutes)`}
          as="select"
          value={values.start}
          onChange={change('start')}
          error={errors.start}
        >
          <option value="">Choose a time</option>
          {times.map((t) => (
            <option key={t} value={t}>
              {t}–{toTime(toMin(t) + p.duration)}
            </option>
          ))}
        </Field>
        <Field
          id="e-interviewer"
          name="interviewerId"
          label="Interviewer"
          as="select"
          value={values.interviewerId}
          onChange={change('interviewerId')}
          error={errors.interviewerId}
        >
          <option value="">Choose an interviewer</option>
          {qualified.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} (
              {i.availability.map((a) => `${a.start}–${a.end}`).join(', ') || 'no time set'})
            </option>
          ))}
        </Field>
        <Field
          id="e-room"
          name="roomId"
          label="Room"
          as="select"
          value={values.roomId}
          onChange={change('roomId')}
          error={errors.roomId}
        >
          <option value="">Choose a room</option>
          {campaignRooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Field>
      </div>
      {qualified.length === 0 ? (
        <p className="notice">
          No interviewer is assigned to {row.position.title}. Add one in Interview setup.
        </p>
      ) : null}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Checking…' : 'Save slot'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
