import { Link } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, PHASE_LABEL } from '../../lib/format.js';
import { Loadable } from '../../components/State.jsx';

// The Executive's home: where the campaign stands, and the steps in order.
export default function ExecHome() {
  useTitle('Recruitment overview');
  const res = useResource('/api/campaign/draft');

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Executive</p>
        <h1>Recruitment overview</h1>
        <p className="lead">
          Run the campaign step by step: publish it, prepare interviews, screen applications,
          confirm the schedule, publish results.
        </p>
      </header>
      <Loadable res={res} what="the campaign">
        {({ campaign: c }) => (
          <section className="panel" aria-labelledby="overview-campaign">
            <h2 id="overview-campaign">{c.name || 'Untitled campaign'}</h2>
            <p className={`phase phase-${c.phase}`}>{PHASE_LABEL[c.phase]}</p>
            <dl className="facts">
              <div>
                <dt>Applications open</dt>
                <dd>{formatDate(c.opensOn)}</dd>
              </div>
              <div>
                <dt>Applications close</dt>
                <dd>{formatDate(c.closesOn)}</dd>
              </div>
              <div>
                <dt>Interview day</dt>
                <dd>{formatDate(c.interviewDate)}</dd>
              </div>
              <div>
                <dt>Last published</dt>
                <dd>{formatMoment(c.publishedAt)}</dd>
              </div>
            </dl>
            {c.hasUnpublishedChanges ? (
              <p className="notice">The draft has changes that are not published yet.</p>
            ) : null}
          </section>
        )}
      </Loadable>
      <section className="panel" aria-labelledby="steps-title">
        <h2 id="steps-title">Steps</h2>
        <ol className="step-links">
          <li>
            <Link to="/executive/campaign">Campaign setup</Link> — details, dates, departments and
            positions; save, preview, publish; close applications.
          </li>
          <li>
            <Link to="/executive/setup">Interview setup</Link> — interviewers and their positions,
            available times, rooms, slot duration.
          </li>
          <li>
            <Link to="/executive/applications">Application review</Link> — screen CVs, shortlist or
            reject, internal notes.
          </li>
          <li>
            <Link to="/executive/schedule">Interview scheduling</Link> — generate, adjust and
            confirm the schedule.
          </li>
          <li>
            <Link to="/executive/results">Interview results</Link> — record and publish Pass or
            Fail.
          </li>
        </ol>
      </section>
    </div>
  );
}
