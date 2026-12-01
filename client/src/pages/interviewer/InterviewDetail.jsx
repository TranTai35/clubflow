import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment } from '../../lib/format.js';
import { focusFirstError, hasErrors } from '../../lib/validate.js';
import { ChoiceGroup, Field, FormMessage } from '../../components/Field.jsx';
import { Empty, Loadable } from '../../components/State.jsx';
import CvViewer from '../../components/CvViewer.jsx';

// C10 — one assigned interview: the application, its CV, and one assessment
// (GET /api/interviews/:applicationId, POST …/assessment).
export default function InterviewDetail() {
  const { applicationId } = useParams();
  useTitle(`Interview ${applicationId}`);
  const res = useResource(`/api/interviews/${encodeURIComponent(applicationId)}`);
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <Link to="/interviewer">My interviews</Link>
        </p>
        <h1>Interview {applicationId}</h1>
      </header>
      {res.status === 'error' && res.error.status === 404 ? (
        <Empty>
          <p>
            There is no interview for {applicationId} yet. Interviews exist once the Executive
            confirms the schedule.
          </p>
          <p>
            <Link to="/interviewer">Back to my interviews</Link>
          </p>
        </Empty>
      ) : (
        <Loadable res={res} what={`interview ${applicationId}`}>
          {({ interview: i }) => (
            <div className="detail-grid">
              <section className="panel" aria-labelledby="who-title">
                <h2 id="who-title">
                  {i.applicant.name} · {i.position.title}
                </h2>
                <dl className="facts compact">
                  <div>
                    <dt>When</dt>
                    <dd>
                      {formatDate(i.date)}, {i.start}–{i.end}
                    </dd>
                  </div>
                  <div>
                    <dt>Room</dt>
                    <dd>{i.room.name}</dd>
                  </div>
                  <div>
                    <dt>Student ID</dt>
                    <dd>{i.application.studentId}</dd>
                  </div>
                  <div>
                    <dt>Faculty</dt>
                    <dd>{i.application.faculty}</dd>
                  </div>
                  <div>
                    <dt>E-mail</dt>
                    <dd>{i.application.email}</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>{i.application.phone}</dd>
                  </div>
                </dl>
                <h3>Motivation statement</h3>
                <p className="statement">{i.application.statement}</p>
                <h3>CV</h3>
                <CvViewer applicationId={i.applicationId} fileName={i.application.cv.fileName} />
              </section>
              <section className="panel" aria-labelledby="assess-title">
                <h2 id="assess-title">Assessment</h2>
                {i.assessment ? (
                  <AssessmentView a={i.assessment} />
                ) : (
                  <AssessmentForm
                    applicationId={i.applicationId}
                    onSaved={(assessment) =>
                      res.setData((d) => ({ interview: { ...d.interview, assessment } }))
                    }
                  />
                )}
              </section>
            </div>
          )}
        </Loadable>
      )}
    </div>
  );
}

function AssessmentView({ a }) {
  return (
    <>
      <p className="notice">
        Submitted {formatMoment(a.submittedAt)}. An interview has one assessment; it cannot be
        changed.
      </p>
      <dl className="facts compact">
        <div>
          <dt>Score</dt>
          <dd>{a.score} / 5</dd>
        </div>
        <div>
          <dt>Recommendation</dt>
          <dd>{a.recommendation === 'pass' ? 'Pass' : 'Fail'}</dd>
        </div>
        <div>
          <dt>Comments</dt>
          <dd>{a.comments}</dd>
        </div>
      </dl>
    </>
  );
}

function validate(v) {
  const e = {};
  if (!v.score) e.score = 'Give a score from 1 to 5.';
  if (!v.recommendation) e.recommendation = 'Choose pass or fail.';
  if (!v.comments.trim() || v.comments.length > 1000)
    e.comments = 'Write your comments (at most 1000 characters).';
  return e;
}

function AssessmentForm({ applicationId, onSaved }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [values, setValues] = useState({ score: '', recommendation: '', comments: '' });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');
  const set = (k, v) => {
    const next = { ...values, [k]: v };
    setValues(next);
    if (tried) setErrors(validate(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFormError('');
    const errs = validate(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    await run(async () => {
      try {
        const { assessment } = await request(`/api/interviews/${applicationId}/assessment`, {
          method: 'POST',
          body: {
            score: Number(values.score),
            recommendation: values.recommendation,
            comments: values.comments.trim(),
          },
        });
        onSaved(assessment);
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
    <form className="form" onSubmit={onSubmit} noValidate>
      <FormMessage>{formError}</FormMessage>
      <ChoiceGroup
        id="a-score"
        name="score"
        legend="Score"
        type="radio"
        inline
        options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))}
        value={values.score}
        onChange={(v) => set('score', v)}
        error={errors.score}
      />
      <ChoiceGroup
        id="a-recommendation"
        name="recommendation"
        legend="Recommendation"
        type="radio"
        inline
        options={[
          { value: 'pass', label: 'Pass' },
          { value: 'fail', label: 'Fail' },
        ]}
        value={values.recommendation}
        onChange={(v) => set('recommendation', v)}
        error={errors.recommendation}
      />
      <Field
        id="a-comments"
        name="comments"
        label="Comments"
        hint={`${values.comments.length} / 1000 characters`}
        as="textarea"
        rows={5}
        value={values.comments}
        onChange={(e) => set('comments', e.target.value)}
        error={errors.comments}
      />
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Sending…' : 'Submit assessment'}
        </button>
      </div>
    </form>
  );
}
