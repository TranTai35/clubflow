import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth, useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { countWords, formatDate, PHASE_LABEL } from '../../lib/format.js';
import { focusFirstError, hasErrors, validateApplication } from '../../lib/validate.js';
import { ChoiceGroup, Field, FormMessage } from '../../components/Field.jsx';
import { Empty, Loadable } from '../../components/State.jsx';

// C5 — the fixed application form (docs/api/03-applications.md, POST /api/applications).
export default function ApplyForm() {
  useTitle('Apply for a position');
  const { positionId } = useParams();
  const campaign = useResource('/api/campaign');
  const slots = useResource('/api/campaign/slots');

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Applicant</p>
        <h1>Apply for a position</h1>
        <p className="lead">
          One application is for one position. To apply for another position, send another
          application.
        </p>
      </header>
      <Loadable res={[campaign, slots]} what="the application form">
        {(c, s) => (
          <ApplicationForm campaign={c.campaign} slots={s.items} initialPosition={positionId} />
        )}
      </Loadable>
    </div>
  );
}

function ApplicationForm({ campaign, slots, initialPosition }) {
  const { user } = useAuth();
  const request = useRequest();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const positions = campaign.departments.flatMap((d) =>
    d.positions.map((p) => ({ ...p, department: d.name })),
  );
  const [values, setValues] = useState({
    positionId: positions.some((p) => p.id === initialPosition) ? initialPosition : '',
    fullName: user?.name ?? '',
    studentId: '',
    email: '',
    phone: '',
    faculty: '',
    statement: '',
    availability: [],
    cv: null,
  });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');

  if (positions.length === 0) {
    return (
      <Empty>
        <p>This campaign has no positions to apply for yet.</p>
        <p>
          <Link to="/">Back to the campaign</Link>
        </p>
      </Empty>
    );
  }

  const set = (k, v) => {
    const next = { ...values, [k]: v };
    setValues(next);
    if (tried) setErrors(validateApplication(next));
  };
  const text = (k) => (e) => set(k, e.target.value);
  const words = countWords(values.statement);
  const err = (k) => (tried ? errors[k] : undefined);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFormError('');
    const errs = validateApplication(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    const fd = new FormData();
    for (const k of ['positionId', 'fullName', 'studentId', 'email', 'phone', 'faculty'])
      fd.append(k, values[k].trim());
    fd.append('statement', values.statement.trim());
    for (const id of values.availability) fd.append('availability', id);
    fd.append('cv', values.cv, values.cv.name);
    await run(async () => {
      try {
        const data = await request('/api/applications', { method: 'POST', body: fd });
        navigate(`/applications/${data.application.id}`, { state: { notice: 'submitted' } });
      } catch (ex) {
        if (ex.code === 'DUPLICATE_APPLICATION' && ex.details.applicationId) {
          navigate(`/applications/${ex.details.applicationId}`, { state: { notice: 'duplicate' } });
        } else if (ex.status === 400) {
          setErrors(ex.details);
          setFormError('Some fields need attention. Nothing was sent.');
          focusFirstError(ex.details);
        } else {
          // CAMPAIGN_CLOSED and anything else: say so and keep what was entered
          setFormError(ex.message);
        }
      }
    });
  };

  return (
    <form className="panel form" onSubmit={onSubmit} noValidate aria-describedby="apply-campaign">
      <p id="apply-campaign" className="note">
        {campaign.name} · applications close {formatDate(campaign.closesOn)} · interviews on{' '}
        {formatDate(campaign.interviewDate)} · {PHASE_LABEL[campaign.phase]}
      </p>
      <FormMessage>{formError}</FormMessage>

      <h2>Position</h2>
      <Field
        id="apply-position"
        name="positionId"
        label="Position"
        as="select"
        value={values.positionId}
        onChange={text('positionId')}
        error={err('positionId')}
      >
        <option value="">Choose a position</option>
        {campaign.departments.map((d) => (
          <optgroup key={d.id} label={d.name}>
            {d.positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </optgroup>
        ))}
      </Field>

      <h2>Student information</h2>
      <div className="fields">
        <Field
          id="apply-name"
          name="fullName"
          label="Full name"
          autoComplete="name"
          value={values.fullName}
          onChange={text('fullName')}
          error={err('fullName')}
        />
        <Field
          id="apply-student-id"
          name="studentId"
          label="Student ID"
          hint="8 digits"
          inputMode="numeric"
          value={values.studentId}
          onChange={text('studentId')}
          error={err('studentId')}
        />
        <Field
          id="apply-email"
          name="email"
          label="E-mail"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={text('email')}
          error={err('email')}
        />
        <Field
          id="apply-phone"
          name="phone"
          label="Phone"
          hint="10 digits, starting with 0"
          type="tel"
          autoComplete="tel"
          value={values.phone}
          onChange={text('phone')}
          error={err('phone')}
        />
        <Field
          id="apply-faculty"
          name="faculty"
          label="Faculty or major"
          className="wide"
          value={values.faculty}
          onChange={text('faculty')}
          error={err('faculty')}
        />
      </div>

      <h2>Your application</h2>
      <Field
        id="apply-cv"
        name="cv"
        label="CV (PDF, at most 5 MB)"
        hint={
          values.cv
            ? `Chosen: ${values.cv.name} (${(values.cv.size / 1024 / 1024).toFixed(2)} MB)`
            : 'Choose a PDF file.'
        }
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => set('cv', e.target.files?.[0] ?? null)}
        error={err('cv')}
      />
      <Field
        id="apply-statement"
        name="statement"
        label="Motivation statement (at most 300 words)"
        hint={`${words} / 300 words`}
        as="textarea"
        rows={8}
        value={values.statement}
        onChange={text('statement')}
        error={err('statement')}
      />
      {slots.length === 0 ? (
        <Empty>
          <p>The club has not published interview slots yet, so availability cannot be chosen.</p>
        </Empty>
      ) : (
        <ChoiceGroup
          id="apply-availability"
          name="availability"
          legend={`When can you attend an interview on ${formatDate(campaign.interviewDate)}?`}
          hint="Choose every slot you can attend."
          options={slots.map((s) => ({ value: s.id, label: `${s.start}–${s.end}` }))}
          value={values.availability}
          onChange={(v) => set('availability', v)}
          error={err('availability')}
        />
      )}

      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Sending…' : 'Submit application'}
        </button>
        <Link className="button-link secondary" to="/">
          Back to the campaign
        </Link>
      </div>
    </form>
  );
}
