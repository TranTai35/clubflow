import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useDebounced, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, plural, STATUS_LABEL } from '../../lib/format.js';
import { downloadText, toCsv } from '../../lib/csv.js';
import { Field, FormMessage } from '../../components/Field.jsx';
import { Badge, Empty, Loadable } from '../../components/State.jsx';
import CvViewer from '../../components/CvViewer.jsx';

// C7 — application review (docs/api/03-applications.md). The list is loaded
// once; search, filters, sort, pagination, statistics and CSV work on it. The
// filters and the open application live in the URL, so closing the drawer
// (or pressing Back) keeps them.

const PAGE_SIZE = 5;
const SORTS = {
  newest: { label: 'Newest first', fn: (a, b) => b.submittedAt.localeCompare(a.submittedAt) },
  oldest: { label: 'Oldest first', fn: (a, b) => a.submittedAt.localeCompare(b.submittedAt) },
  name: {
    label: 'Applicant name (A–Z)',
    fn: (a, b) =>
      a.applicant.name.localeCompare(b.applicant.name, 'vi') || a.id.localeCompare(b.id),
  },
  id: { label: 'Application ID', fn: (a, b) => a.id.localeCompare(b.id) },
};

export default function ApplicationReview() {
  useTitle('Application review');
  const list = useResource('/api/applications');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Executive · Step 3</p>
        <h1>Application review</h1>
        <p className="lead">
          Screen each application on its own. A student who applied for two positions has two
          applications; a decision on one does not change the other.
        </p>
      </header>
      <Loadable res={list} what="the applications">
        {({ items }) => (
          <Review
            items={items}
            setItems={(fn) => list.setData((d) => ({ ...d, items: fn(d.items) }))}
          />
        )}
      </Loadable>
    </div>
  );
}

function Review({ items, setItems }) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const position = params.get('position') || '';
  const status = params.get('status') || '';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';
  const open = params.get('open') || '';

  // the search box updates the URL once typing pauses (no request is sent: the list is local)
  const [search, setSearch] = useState(q);
  const debounced = useDebounced(search, 250);
  useEffect(() => {
    if (debounced === q) return;
    const next = new URLSearchParams(params);
    if (debounced) next.set('q', debounced);
    else next.delete('q');
    next.delete('page');
    setParams(next, { replace: true });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    next.delete('page');
    setParams(next, { replace: true });
  };
  const linkWith = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, String(v));
      else next.delete(k);
    }
    const s = next.toString();
    return s ? `?${s}` : '?';
  };

  const positions = useMemo(() => {
    const m = new Map();
    for (const a of items) m.set(a.position.id, a.position.title);
    return [...m.entries()]
      .map(([id, title]) => ({ id, title }))
      .sort((x, y) => x.title.localeCompare(y.title));
  }, [items]);

  const stats = useMemo(
    () => ({
      total: items.length,
      applicants: new Set(items.map((a) => a.applicant.id)).size,
      submitted: items.filter((a) => a.status === 'submitted').length,
      shortlisted: items.filter((a) => a.status === 'shortlisted').length,
      rejected: items.filter((a) => a.status === 'rejected').length,
    }),
    [items],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items
      .filter((a) => !position || a.position.id === position)
      .filter((a) => !status || a.status === status)
      .filter(
        (a) =>
          !needle ||
          [a.id, a.applicant.name, a.applicant.studentId, a.applicant.email, a.position.title].some(
            (x) => x.toLowerCase().includes(needle),
          ),
      )
      .sort(SORTS[sort].fn);
  }, [items, q, position, status, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const confirmed = items.some((a) => a.interview);

  const exportCsv = () => {
    const csv = toCsv(filtered, [
      { label: 'Application', value: (a) => a.id },
      { label: 'Applicant', value: (a) => a.applicant.name },
      { label: 'Student ID', value: (a) => a.applicant.studentId },
      { label: 'E-mail', value: (a) => a.applicant.email },
      { label: 'Position', value: (a) => a.position.title },
      { label: 'Department', value: (a) => a.position.department },
      { label: 'Submitted', value: (a) => a.submittedAt },
      { label: 'Status', value: (a) => STATUS_LABEL[a.status] },
    ]);
    downloadText('clubflow-applications.csv', csv);
  };

  return (
    <div className={`review-layout ${open ? 'has-drawer' : ''}`}>
      <div className="review-main">
        <section className="panel" aria-labelledby="stats-title">
          <h2 id="stats-title">Statistics</h2>
          <ul className="stats">
            <li>
              <span className="stat-value">{stats.total}</span>{' '}
              {stats.total === 1 ? 'application' : 'applications'}
            </li>
            <li>
              <span className="stat-value">{stats.applicants}</span>{' '}
              {stats.applicants === 1 ? 'applicant' : 'applicants'}
            </li>
            <li>
              <span className="stat-value">{stats.submitted}</span> waiting for review
            </li>
            <li>
              <span className="stat-value">{stats.shortlisted}</span> shortlisted
            </li>
            <li>
              <span className="stat-value">{stats.rejected}</span> rejected
            </li>
          </ul>
        </section>

        <section className="panel" aria-labelledby="list-title">
          <h2 id="list-title">Applications</h2>
          <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
            <Field
              id="f-search"
              label="Search"
              type="search"
              placeholder="Name, student ID, e-mail or A01"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Field
              id="f-position"
              label="Position"
              as="select"
              value={position}
              onChange={(e) => setParam('position', e.target.value)}
            >
              <option value="">All positions</option>
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Field>
            <Field
              id="f-status"
              label="Status"
              as="select"
              value={status}
              onChange={(e) => setParam('status', e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="submitted">Submitted</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="rejected">Rejected</option>
            </Field>
            <Field
              id="f-sort"
              label="Sort"
              as="select"
              value={sort}
              onChange={(e) => setParam('sort', e.target.value === 'newest' ? '' : e.target.value)}
            >
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </Field>
          </form>

          <div className="toolbar">
            <p aria-live="polite">
              {filtered.length === 0
                ? 'No application to show.'
                : `Showing ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + shown.length} of ${filtered.length}`}
              {filtered.length !== items.length ? ` (filtered from ${items.length})` : ''}
            </p>
            <button type="button" onClick={exportCsv} disabled={filtered.length === 0}>
              Export CSV
            </button>
          </div>

          {items.length === 0 ? (
            <Empty>
              <p>No applications yet. They appear here once students apply.</p>
            </Empty>
          ) : filtered.length === 0 ? (
            <Empty>
              <p>No application matches these filters.</p>
              <p>
                <Link to="?">Clear the filters</Link>
              </p>
            </Empty>
          ) : (
            <div className="table-wrap" role="region" aria-labelledby="list-title" tabIndex={0}>
              <table>
                <caption className="visually-hidden">
                  Applications, page {page} of {pages}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Application</th>
                    <th scope="col">Applicant</th>
                    <th scope="col">Position</th>
                    <th scope="col">Submitted</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="visually-hidden">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.id} className={a.id === open ? 'selected' : undefined}>
                      <td>{a.id}</td>
                      <td>
                        {a.applicant.name}
                        <span className="block muted">{a.applicant.studentId}</span>
                      </td>
                      <td>{a.position.title}</td>
                      <td>{formatMoment(a.submittedAt)}</td>
                      <td>
                        <Badge status={a.status}>{STATUS_LABEL[a.status]}</Badge>
                      </td>
                      <td>
                        <Link
                          className="button-link small"
                          to={linkWith({ open: a.id })}
                          aria-current={a.id === open ? 'true' : undefined}
                        >
                          Review<span className="visually-hidden"> {a.id}</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 ? (
            <nav className="pagination" aria-label="Pages of applications">
              {page > 1 ? (
                <Link className="button-link secondary" to={linkWith({ page: page - 1 })}>
                  Previous page
                </Link>
              ) : null}
              <p>
                Page {page} of {pages}
              </p>
              {page < pages ? (
                <Link className="button-link secondary" to={linkWith({ page: page + 1 })}>
                  Next page
                </Link>
              ) : null}
            </nav>
          ) : null}
        </section>

        <section className="panel" aria-labelledby="next-title">
          <h2 id="next-title">Next step</h2>
          {stats.shortlisted > 0 ? (
            <p>
              <Link className="button-link" to="/executive/schedule">
                Continue to Interview Scheduling
              </Link>
            </p>
          ) : (
            <p>Shortlist at least one application to continue to interview scheduling.</p>
          )}
        </section>
      </div>

      {open ? (
        <Drawer
          key={open}
          id={open}
          closeTo={linkWith({ open: '' })}
          locked={confirmed}
          onChanged={(app) =>
            setItems((list) =>
              list.map((a) =>
                a.id === app.id
                  ? { ...a, status: app.status, interview: app.interview, result: app.result }
                  : a,
              ),
            )
          }
        />
      ) : null}
    </div>
  );
}

function Drawer({ id, closeTo, locked, onChanged }) {
  const res = useResource(`/api/applications/${encodeURIComponent(id)}`);
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
  }, [id]);

  return (
    <section className="panel drawer" aria-labelledby="drawer-title">
      <div className="drawer-head">
        <h2 id="drawer-title" ref={heading} tabIndex={-1}>
          Application {id}
        </h2>
        <Link className="button-link secondary" to={closeTo}>
          Close<span className="visually-hidden"> application {id}</span>
        </Link>
      </div>
      <Loadable res={res} what={`application ${id}`}>
        {({ application }) => (
          <DrawerBody
            app={application}
            locked={locked}
            onSaved={(app) => {
              res.setData({ application: app });
              onChanged(app);
            }}
          />
        )}
      </Loadable>
    </section>
  );
}

function DrawerBody({ app, locked, onSaved }) {
  const request = useRequest();
  const decision = useAction();
  const noteAction = useAction();
  const [note, setNote] = useState(app.note);
  const [noteError, setNoteError] = useState('');
  const [message, setMessage] = useState(null);

  const decide = async (status) => {
    if (decision.busy) return;
    setMessage(null);
    await decision.run(async () => {
      try {
        const { application } = await request(`/api/applications/${app.id}/status`, {
          method: 'PATCH',
          body: { status },
        });
        onSaved(application);
        setMessage({
          kind: 'success',
          text: `${application.id} is now ${STATUS_LABEL[application.status].toLowerCase()}. Other applications did not change.`,
        });
      } catch (e) {
        setMessage({ kind: 'error', text: e.message });
      }
    });
  };

  const saveNote = async (e) => {
    e.preventDefault();
    if (noteAction.busy) return;
    setMessage(null);
    if (note.length > 1000) {
      setNoteError('The note must be text of at most 1000 characters.');
      return;
    }
    setNoteError('');
    await noteAction.run(async () => {
      try {
        const { application } = await request(`/api/applications/${app.id}/note`, {
          method: 'PUT',
          body: { note },
        });
        onSaved(application);
        setNote(application.note);
        setMessage({ kind: 'success', text: 'Internal note saved.' });
      } catch (ex) {
        if (ex.status === 400) setNoteError(ex.details.note || ex.message);
        else setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  return (
    <div className="drawer-body">
      <p>
        <Badge status={app.status}>{STATUS_LABEL[app.status]}</Badge> {app.position.title} ·{' '}
        {app.position.department}
      </p>
      <dl className="facts compact">
        <div>
          <dt>Applicant</dt>
          <dd>{app.applicant.name}</dd>
        </div>
        <div>
          <dt>Student ID</dt>
          <dd>{app.applicant.studentId}</dd>
        </div>
        <div>
          <dt>E-mail</dt>
          <dd>{app.applicant.email}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{app.phone}</dd>
        </div>
        <div>
          <dt>Faculty</dt>
          <dd>{app.faculty}</dd>
        </div>
        <div>
          <dt>Submitted</dt>
          <dd>{formatMoment(app.submittedAt)}</dd>
        </div>
        <div>
          <dt>Available</dt>
          <dd>
            {app.availability.length
              ? app.availability.map((s) => `${s.start}–${s.end}`).join(', ')
              : 'No slot chosen.'}
          </dd>
        </div>
        {app.interview ? (
          <div>
            <dt>Interview</dt>
            <dd>
              {formatDate(app.interview.date)}, {app.interview.start}–{app.interview.end},{' '}
              {app.interview.room}
            </dd>
          </div>
        ) : null}
      </dl>

      <h3>Motivation statement</h3>
      <p className="statement">{app.statement}</p>

      <h3>CV</h3>
      <CvViewer applicationId={app.id} fileName={app.cv.fileName} />

      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>

      <form className="form" onSubmit={saveNote} noValidate>
        <h3>Internal note</h3>
        <Field
          id="note"
          name="note"
          label="Note for the recruitment team (applicants and interviewers never see it)"
          hint={`${note.length} / 1000 characters`}
          as="textarea"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={noteError}
          disabled={locked}
        />
        <div className="actions">
          <button type="submit" disabled={locked || noteAction.busy}>
            {noteAction.busy ? 'Saving…' : 'Save note'}
          </button>
        </div>
      </form>

      <h3>CV screening decision</h3>
      {locked ? (
        <p className="notice">
          The interview schedule is confirmed: screening decisions are read-only.
        </p>
      ) : null}
      <div className="actions">
        <button
          type="button"
          className="primary"
          onClick={() => decide('shortlisted')}
          disabled={locked || decision.busy || app.status === 'shortlisted'}
        >
          Shortlist Candidate
        </button>
        <button
          type="button"
          className="danger"
          onClick={() => decide('rejected')}
          disabled={locked || decision.busy || app.status === 'rejected'}
        >
          Reject
        </button>
      </div>
      {!locked && app.status !== 'submitted' ? (
        <p className="muted">You can change the decision until the schedule is confirmed.</p>
      ) : null}
    </div>
  );
}
