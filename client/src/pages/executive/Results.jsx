import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, plural } from '../../lib/format.js';
import { ChoiceGroup, FormMessage } from '../../components/Field.jsx';
import { Badge, Empty, Loadable } from '../../components/State.jsx';

// C11 (Executive) — record Pass or Fail for each interviewed application and
// publish it (docs/api/07-results.md). One form per application.
export default function Results() {
  useTitle('Interview results');
  const res = useResource('/api/interviews');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Executive · Step 5</p>
        <h1>Interview results</h1>
        <p className="lead">
          Each application gets its own result. Recording keeps it private; publishing shows it to
          the applicant and sends a notification.
        </p>
      </header>
      <Loadable res={res} what="the interviews">
        {({ items }) =>
          items.length === 0 ? (
            <Empty>
              <p>No interviews yet. Results are recorded after the schedule is confirmed.</p>
              <p>
                <Link to="/executive/schedule">Go to interview scheduling</Link>
              </p>
            </Empty>
          ) : (
            <section aria-labelledby="results-title">
              <h2 id="results-title">
                {plural(items.length, 'interview')} ·{' '}
                {items.filter((i) => i.result?.publishedAt).length} published ·{' '}
                {items.filter((i) => i.assessment).length} assessed
              </h2>
              <ul className="card-list">
                {items.map((i) => (
                  <ResultCard
                    key={i.applicationId}
                    interview={i}
                    onChanged={(result) =>
                      res.setData((d) => ({
                        ...d,
                        items: d.items.map((x) =>
                          x.applicationId === i.applicationId ? { ...x, result } : x,
                        ),
                      }))
                    }
                  />
                ))}
              </ul>
            </section>
          )
        }
      </Loadable>
    </div>
  );
}

function ResultCard({ interview: i, onChanged }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [decision, setDecision] = useState(i.result?.decision || '');
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null);
  const published = Boolean(i.result?.publishedAt);
  const fieldId = `decision-${i.applicationId}`;

  const record = async (e) => {
    e.preventDefault();
    if (busy) return;
    setMessage(null);
    if (!decision) {
      setError('Choose pass or fail.');
      document.getElementById(`${fieldId}-0`)?.focus();
      return;
    }
    setError('');
    await run(async () => {
      try {
        const { application } = await request(`/api/applications/${i.applicationId}/result`, {
          method: 'PUT',
          body: { decision },
        });
        onChanged(application.result);
        setMessage({
          kind: 'success',
          text: `Recorded ${application.result.decision === 'pass' ? 'Pass' : 'Fail'} for ${i.applicationId}. Not published yet.`,
        });
      } catch (ex) {
        if (ex.status === 400) setError(ex.details.decision || ex.message);
        else setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  const publish = async () => {
    if (busy) return;
    setMessage(null);
    await run(async () => {
      try {
        const { application } = await request(
          `/api/applications/${i.applicationId}/result/publish`,
          { method: 'POST' },
        );
        onChanged(application.result);
        setMessage({
          kind: 'success',
          text: `Published. ${i.applicant.name} sees the result on ${i.applicationId} and has a notification.`,
        });
      } catch (ex) {
        setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  return (
    <li className="panel result-card">
      <h3>
        {i.applicationId} · {i.applicant.name} · {i.position.title}
      </h3>
      <p className="muted">
        {formatDate(i.date)}, {i.start}–{i.end}, {i.room.name} · interviewer {i.interviewer.name}
      </p>
      <p>
        <strong>Assessment:</strong>{' '}
        {i.assessment
          ? `${i.assessment.score}/5, recommends ${i.assessment.recommendation === 'pass' ? 'Pass' : 'Fail'} — ${i.assessment.comments}`
          : 'not submitted yet.'}
      </p>
      <p>
        <strong>Result:</strong>{' '}
        {i.result ? (
          <>
            <Badge status={i.result.decision}>
              {i.result.decision === 'pass' ? 'Pass' : 'Fail'}
            </Badge>{' '}
            {published
              ? `published ${formatMoment(i.result.publishedAt)}`
              : 'recorded, not published'}
          </>
        ) : (
          'not recorded'
        )}
      </p>
      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>
      {published ? null : (
        <form className="form" onSubmit={record} noValidate>
          <ChoiceGroup
            id={fieldId}
            name={`decision-${i.applicationId}`}
            legend={`Decision for ${i.applicationId}`}
            type="radio"
            inline
            options={[
              { value: 'pass', label: 'Pass' },
              { value: 'fail', label: 'Fail' },
            ]}
            value={decision}
            onChange={(v) => {
              setDecision(v);
              setError('');
            }}
            error={error}
          />
          <div className="actions">
            <button type="submit" disabled={busy}>
              Record result<span className="visually-hidden"> for {i.applicationId}</span>
            </button>
            <button
              type="button"
              className="primary"
              onClick={publish}
              disabled={busy || !i.result}
            >
              Publish result<span className="visually-hidden"> for {i.applicationId}</span>
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
