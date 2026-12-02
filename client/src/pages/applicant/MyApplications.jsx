import { Link } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, plural, STATUS_LABEL } from '../../lib/format.js';
import { Badge, Empty, Loadable } from '../../components/State.jsx';
import { resultText, screeningText } from './statusText.js';

// C6 — one row per application of the signed-in applicant, from GET /api/applications.
export default function MyApplications() {
  useTitle('My applications');
  const res = useResource('/api/applications');

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Applicant</p>
        <h1>My applications</h1>
        <p className="lead">
          Each application is for one position and moves on its own: screening, interview, result.
        </p>
        <p>
          <Link className="button-link secondary" to="/">
            Apply for another position
          </Link>
        </p>
      </header>
      <Loadable res={res} what="your applications">
        {({ items }) =>
          items.length === 0 ? (
            <Empty>
              <p>You have not applied for any position yet.</p>
              <p>
                <Link to="/">See the campaign and its positions</Link>
              </p>
            </Empty>
          ) : (
            <section aria-labelledby="apps-title">
              <h2 id="apps-title">{plural(items.length, 'application')}</h2>
              <ul className="card-list">
                {items.map((a) => (
                  <li key={a.id} className="panel app-card">
                    <h3>
                      {a.position.title} <span className="muted">({a.id})</span>
                    </h3>
                    <dl className="facts compact">
                      <div>
                        <dt>Department</dt>
                        <dd>{a.position.department}</dd>
                      </div>
                      <div>
                        <dt>Submitted</dt>
                        <dd>{formatMoment(a.submittedAt)}</dd>
                      </div>
                      <div>
                        <dt>CV screening</dt>
                        <dd>
                          <Badge status={a.status}>{STATUS_LABEL[a.status]}</Badge>{' '}
                          {screeningText(a.status, a.interview)}
                        </dd>
                      </div>
                      <div>
                        <dt>Interview</dt>
                        <dd>
                          {a.interview
                            ? `${formatDate(a.interview.date)}, ${a.interview.start}–${a.interview.end}, ${a.interview.room}`
                            : a.status === 'shortlisted'
                              ? 'Not confirmed yet.'
                              : 'No interview.'}
                        </dd>
                      </div>
                      <div>
                        <dt>Result</dt>
                        <dd>
                          {a.result ? (
                            <strong>{resultText(a.result)}</strong>
                          ) : (
                            'Not published yet.'
                          )}
                        </dd>
                      </div>
                    </dl>
                    <p>
                      <Link className="button-link secondary" to={`/applications/${a.id}`}>
                        Open application {a.id}
                      </Link>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )
        }
      </Loadable>
    </div>
  );
}
