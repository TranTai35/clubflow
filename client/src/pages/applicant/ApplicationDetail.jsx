import { Link, useLocation, useParams } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, STATUS_LABEL } from '../../lib/format.js';
import { Badge, Loadable } from '../../components/State.jsx';
import { FormMessage } from '../../components/Field.jsx';
import CvViewer from '../../components/CvViewer.jsx';
import { resultText, screeningText } from './statusText.js';

// C5 (after submitting, or the existing application), C6, C11 — one application of the applicant.
export default function ApplicationDetail() {
  const { id } = useParams();
  useTitle(`Application ${id}`);
  const { state } = useLocation();
  const res = useResource(`/api/applications/${encodeURIComponent(id)}`);

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <Link to="/my-applications">My applications</Link>
        </p>
        <h1>Application {id}</h1>
      </header>
      {state?.notice === 'submitted' ? (
        <FormMessage kind="success">
          Your application was submitted. You can follow it here and on My applications.
        </FormMessage>
      ) : null}
      {state?.notice === 'duplicate' ? (
        <FormMessage kind="info">
          You already applied for this position, so nothing new was sent. This is your existing
          application.
        </FormMessage>
      ) : null}
      <Loadable res={res} what={`application ${id}`}>
        {({ application: a }) => (
          <div className="detail-grid">
            <section className="panel" aria-labelledby="progress-title">
              <h2 id="progress-title">
                {a.position.title} · {a.position.department}
              </h2>
              <ol className="progress">
                <li className="done">
                  <strong>Submitted</strong> {formatMoment(a.submittedAt)}
                </li>
                <li className={a.status === 'submitted' ? 'current' : 'done'}>
                  <strong>CV screening</strong>{' '}
                  <Badge status={a.status}>{STATUS_LABEL[a.status]}</Badge>
                  <span className="block">{screeningText(a.status, a.interview)}</span>
                </li>
                {a.status !== 'rejected' ? (
                  <li className={a.interview ? 'done' : 'todo'}>
                    <strong>Interview</strong>{' '}
                    {a.interview
                      ? `${formatDate(a.interview.date)}, ${a.interview.start}–${a.interview.end}, ${a.interview.room}`
                      : 'Not confirmed yet.'}
                  </li>
                ) : null}
                {a.status !== 'rejected' ? (
                  <li className={a.result ? 'done' : 'todo'}>
                    <strong>Result</strong> {a.result ? resultText(a.result) : 'Not published yet.'}
                  </li>
                ) : null}
              </ol>
            </section>

            <section className="panel" aria-labelledby="details-title">
              <h2 id="details-title">What you sent</h2>
              <dl className="facts compact">
                <div>
                  <dt>Full name</dt>
                  <dd>{a.applicant.name}</dd>
                </div>
                <div>
                  <dt>Student ID</dt>
                  <dd>{a.applicant.studentId}</dd>
                </div>
                <div>
                  <dt>E-mail</dt>
                  <dd>{a.applicant.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{a.phone}</dd>
                </div>
                <div>
                  <dt>Faculty</dt>
                  <dd>{a.faculty}</dd>
                </div>
                <div>
                  <dt>Available</dt>
                  <dd>
                    {a.availability.length
                      ? a.availability.map((s) => `${s.start}–${s.end}`).join(', ')
                      : 'No slot chosen.'}
                  </dd>
                </div>
              </dl>
              <h3>Motivation statement</h3>
              <p className="statement">{a.statement}</p>
              <h3>CV</h3>
              <CvViewer applicationId={a.id} fileName={a.cv.fileName} embed={false} />
            </section>
          </div>
        )}
      </Loadable>
    </div>
  );
}
