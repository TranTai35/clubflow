import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { focusFirstError, hasErrors, TIME, toMin } from '../../lib/validate.js';
import { ChoiceGroup, Field, FieldError, FormMessage } from '../../components/Field.jsx';
import { Empty, Loadable } from '../../components/State.jsx';

// C4 — interviewers → positions, their available times, rooms, one slot duration
// (docs/api/02-setup.md).
export default function InterviewSetup() {
  useTitle('Interview setup');
  const setup = useResource('/api/interview-setup');
  const rooms = useResource('/api/rooms');
  const campaign = useResource('/api/campaign');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Executive · Step 2</p>
        <h1>Interview setup</h1>
        <p className="lead">
          Assign each interviewer to the positions they interview for and enter when they are free
          on the interview day. Choose the rooms and one slot duration for every interview.
        </p>
      </header>
      <Loadable res={[setup, rooms, campaign]} what="the interview setup">
        {(s, r, c) => <SetupForm initial={s.setup} rooms={r.items} campaign={c.campaign} />}
      </Loadable>
    </div>
  );
}

const toForm = (s) => ({
  slotDuration: String(s.slotDuration),
  roomIds: [...s.roomIds],
  interviewers: s.interviewers.map((i) => ({
    ...i,
    availability: i.availability.map((a) => ({ ...a })),
  })),
});

// docs/api/02-setup.md: 07:00–20:00, on a 5-minute mark.
const okTime = (t) =>
  TIME.test(t) && toMin(t) >= 7 * 60 && toMin(t) <= 20 * 60 && toMin(t) % 5 === 0;
const TIME_MESSAGE =
  'Enter a time between 07:00 and 20:00, on a 5-minute mark (for example 16:05).';

/** The interviewers sent to the API (the ones given a position or a time) and their index in the form. */
function included(v) {
  return v.interviewers
    .map((iv, formIndex) => ({ iv, formIndex }))
    .filter(({ iv }) => iv.positionIds.length > 0 || iv.availability.length > 0);
}

/** Errors keyed like the API's details (interviewers[k] = k-th interviewer sent). */
function validate(v) {
  const e = {};
  if (!['15', '20', '30'].includes(v.slotDuration)) e.slotDuration = 'Choose 15, 20 or 30 minutes.';
  if (v.roomIds.length === 0) e.roomIds = 'Choose at least one room.';
  included(v).forEach(({ iv }, k) => {
    const at = `interviewers[${k}]`;
    if (iv.positionIds.length === 0) e[`${at}.positionIds`] = 'Choose at least one position.';
    iv.availability.forEach((r, j) => {
      const rat = `${at}.availability[${j}]`;
      if (!okTime(r.start)) e[`${rat}.start`] = TIME_MESSAGE;
      if (!okTime(r.end)) e[`${rat}.end`] = TIME_MESSAGE;
      else if (okTime(r.start) && toMin(r.end) <= toMin(r.start))
        e[`${rat}.end`] = 'The end must be later than the start.';
    });
  });
  return e;
}

function SetupForm({ initial, rooms, campaign }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [locked, setLocked] = useState(initial.locked);
  const [values, setValues] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState(null);
  const positions = campaign.departments.flatMap((d) =>
    d.positions.map((p) => ({ value: p.id, label: `${p.title} (${d.name})` })),
  );

  // form index → the key the API uses for that interviewer
  const keyOf = {};
  included(values).forEach(({ formIndex }, k) => {
    keyOf[formIndex] = `interviewers[${k}]`;
  });

  const update = (fn) => {
    const next = fn(structuredClone(values));
    setValues(next);
    if (tried) setErrors(validate(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setMessage(null);
    const errs = validate(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      setMessage({ kind: 'error', text: 'Some fields need attention. Nothing was saved.' });
      focusFirstError(errs);
      return;
    }
    const body = {
      slotDuration: Number(values.slotDuration),
      roomIds: values.roomIds,
      interviewers: included(values).map(({ iv }) => ({
        id: iv.id,
        positionIds: iv.positionIds,
        availability: iv.availability,
      })),
    };
    await run(async () => {
      try {
        const { setup } = await request('/api/interview-setup', { method: 'PUT', body });
        setValues(toForm(setup));
        setLocked(setup.locked);
        setErrors({});
        setMessage({ kind: 'success', text: 'Interview setup saved.' });
      } catch (ex) {
        if (ex.status === 400) {
          setErrors(ex.details);
          setMessage({ kind: 'error', text: ex.message });
          focusFirstError(ex.details);
        } else {
          if (ex.code === 'CAMPAIGN_LOCKED') setLocked(true);
          setMessage({ kind: 'error', text: ex.message });
        }
      }
    });
  };

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {locked ? (
        <p className="notice">The interview schedule is confirmed: the setup is read-only.</p>
      ) : null}
      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>
      <fieldset className="plain" disabled={locked}>
        <legend className="visually-hidden">Interview setup</legend>

        <section className="panel" aria-labelledby="general-title">
          <h2 id="general-title">Interview day, duration and rooms</h2>
          <p>
            Interview day: <strong>{formatDate(initial.interviewDate)}</strong> (set on the
            campaign).
          </p>
          <ChoiceGroup
            id="setup-duration"
            name="slotDuration"
            legend="Slot duration for every interview"
            type="radio"
            inline
            options={[
              { value: '15', label: '15 minutes' },
              { value: '20', label: '20 minutes' },
              { value: '30', label: '30 minutes' },
            ]}
            value={values.slotDuration}
            onChange={(v) => update((x) => ({ ...x, slotDuration: v }))}
            error={errors.slotDuration}
          />
          {rooms.length === 0 ? (
            <Empty>
              <p>The club has no rooms in its list yet.</p>
            </Empty>
          ) : (
            <ChoiceGroup
              id="setup-rooms"
              name="roomIds"
              legend="Rooms used for this campaign"
              hint="One interview per room at a time."
              options={rooms.map((r) => ({ value: r.id, label: r.name }))}
              value={values.roomIds}
              onChange={(v) => update((x) => ({ ...x, roomIds: v }))}
              error={errors.roomIds}
            />
          )}
        </section>

        <section className="panel" aria-labelledby="interviewers-title">
          <h2 id="interviewers-title">Interviewers</h2>
          {values.interviewers.length === 0 ? (
            <Empty>
              <p>There are no interviewer accounts yet.</p>
            </Empty>
          ) : null}
          {positions.length === 0 && values.interviewers.length > 0 ? (
            <p className="notice">
              The campaign has no positions yet, so interviewers cannot be assigned.
            </p>
          ) : null}
          {values.interviewers.map((iv, i) => {
            const key = keyOf[i] || `unsent[${i}]`;
            return (
              <fieldset className="row-group" key={iv.id}>
                <legend>{iv.name}</legend>
                <ChoiceGroup
                  id={`iv${i}-positions`}
                  name={`${key}.positionIds`}
                  legend="Interviews for"
                  inline
                  options={positions}
                  value={iv.positionIds}
                  onChange={(v) =>
                    update((x) => {
                      x.interviewers[i].positionIds = v;
                      return x;
                    })
                  }
                  error={errors[`${key}.positionIds`]}
                />
                <h3 className="small-heading">Available on the interview day</h3>
                {iv.availability.length === 0 ? (
                  <p className="muted">No available time entered.</p>
                ) : null}
                {iv.availability.map((r, j) => (
                  <div className="time-row" key={`${iv.id}-${j}`}>
                    <Field
                      id={`iv${i}-a${j}-start`}
                      name={`${key}.availability[${j}].start`}
                      label={`From (range ${j + 1})`}
                      type="time"
                      step="300"
                      value={r.start}
                      onChange={(e) =>
                        update((x) => {
                          x.interviewers[i].availability[j].start = e.target.value;
                          return x;
                        })
                      }
                      error={errors[`${key}.availability[${j}].start`]}
                    />
                    <Field
                      id={`iv${i}-a${j}-end`}
                      name={`${key}.availability[${j}].end`}
                      label={`To (range ${j + 1})`}
                      type="time"
                      step="300"
                      value={r.end}
                      onChange={(e) =>
                        update((x) => {
                          x.interviewers[i].availability[j].end = e.target.value;
                          return x;
                        })
                      }
                      error={errors[`${key}.availability[${j}].end`]}
                    />
                    <button
                      type="button"
                      className="danger"
                      onClick={() =>
                        update((x) => {
                          x.interviewers[i].availability.splice(j, 1);
                          return x;
                        })
                      }
                    >
                      Remove range {j + 1}
                    </button>
                  </div>
                ))}
                <FieldError id={`iv${i}-availability`} error={errors[`${key}.availability`]} />
                <div className="actions">
                  <button
                    type="button"
                    onClick={() =>
                      update((x) => {
                        x.interviewers[i].availability.push({ start: '', end: '' });
                        return x;
                      })
                    }
                  >
                    Add a time range for {iv.name}
                  </button>
                </div>
              </fieldset>
            );
          })}
        </section>

        <div className="actions sticky-actions">
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save setup'}
          </button>
          <Link className="button-link secondary" to="/executive/applications">
            Go to Applications
          </Link>
        </div>
      </fieldset>
    </form>
  );
}
