import { Link } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, plural } from '../../lib/format.js';
import { Badge, Empty, Loadable } from '../../components/State.jsx';

// C10 — the interviews assigned to the signed-in interviewer (GET /api/interviews).
export default function InterviewerHome() {
  useTitle('My interviews');
  const res = useResource('/api/interviews');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Interviewer</p>
        <h1>My interviews</h1>
        <p className="lead">
          The interviews assigned to you in the confirmed schedule. Submit one assessment after each
          interview.
        </p>
      </header>
      <Loadable res={res} what="your interviews">
        {({ items }) =>
          items.length === 0 ? (
            <Empty>
              <p>
                No interviews assigned to you yet. They appear here once the Executive confirms the
                schedule.
              </p>
            </Empty>
          ) : (
            <section aria-labelledby="int-title">
              <h2 id="int-title">
                {plural(items.length, 'interview')} · {items.filter((i) => !i.assessment).length} to
                assess
              </h2>
              <ul className="card-list">
                {items.map((i) => (
                  <li key={i.applicationId} className="panel app-card">
                    <h3>
                      {i.start}–{i.end} · {i.applicant.name}
                    </h3>
                    <p>
                      {formatDate(i.date)} · {i.room.name} · {i.position.title} ({i.applicationId})
                    </p>
                    <p>
                      {i.assessment ? (
                        <Badge status="done">Assessed</Badge>
                      ) : (
                        <Badge status="submitted">To assess</Badge>
                      )}
                    </p>
                    <p>
                      <Link
                        className="button-link secondary"
                        to={`/interviewer/interviews/${i.applicationId}`}
                      >
                        Open interview {i.applicationId}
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
