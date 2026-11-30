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
  newest: { label: 'Mới nhất trước', fn: (a, b) => b.submittedAt.localeCompare(a.submittedAt) },
  oldest: { label: 'Cũ nhất trước', fn: (a, b) => a.submittedAt.localeCompare(b.submittedAt) },
  name: { label: 'Tên ứng viên (A–Z)', fn: (a, b) => a.applicant.name.localeCompare(b.applicant.name, 'vi') || a.id.localeCompare(b.id) },
  id: { label: 'Mã hồ sơ', fn: (a, b) => a.id.localeCompare(b.id) },
};

export default function ApplicationReview() {
  useTitle('Duyệt hồ sơ');
  const list = useResource('/api/applications');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ban điều hành · Bước 3</p>
        <h1>Duyệt hồ sơ</h1>
        <p className="lead">Duyệt từng hồ sơ riêng. Sinh viên ứng tuyển hai vị trí sẽ có hai hồ sơ; quyết định cho hồ sơ này không ảnh hưởng hồ sơ kia.</p>
      </header>
      <Loadable res={list} what="danh sách hồ sơ">
        {({ items }) => <Review items={items} setItems={(fn) => list.setData((d) => ({ ...d, items: fn(d.items) }))} />}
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
    return [...m.entries()].map(([id, title]) => ({ id, title })).sort((x, y) => x.title.localeCompare(y.title));
  }, [items]);

  const stats = useMemo(() => ({
    total: items.length,
    applicants: new Set(items.map((a) => a.applicant.id)).size,
    submitted: items.filter((a) => a.status === 'submitted').length,
    shortlisted: items.filter((a) => a.status === 'shortlisted').length,
    rejected: items.filter((a) => a.status === 'rejected').length,
  }), [items]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items
      .filter((a) => !position || a.position.id === position)
      .filter((a) => !status || a.status === status)
      .filter((a) => !needle || [a.id, a.applicant.name, a.applicant.studentId, a.applicant.email, a.position.title].some((x) => x.toLowerCase().includes(needle)))
      .sort(SORTS[sort].fn);
  }, [items, q, position, status, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pages);
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const confirmed = items.some((a) => a.interview);

  const exportCsv = () => {
    const csv = toCsv(filtered, [
      { label: 'Mã hồ sơ', value: (a) => a.id },
      { label: 'Ứng viên', value: (a) => a.applicant.name },
      { label: 'MSSV', value: (a) => a.applicant.studentId },
      { label: 'E-mail', value: (a) => a.applicant.email },
      { label: 'Vị trí', value: (a) => a.position.title },
      { label: 'Ban', value: (a) => a.position.department },
      { label: 'Ngày nộp', value: (a) => a.submittedAt },
      { label: 'Trạng thái', value: (a) => STATUS_LABEL[a.status] },
    ]);
    downloadText('clubflow-ho-so.csv', csv);
  };

  return (
    <div className={`review-layout ${open ? 'has-drawer' : ''}`}>
      <div className="review-main">
        <section className="panel" aria-labelledby="stats-title">
          <h2 id="stats-title">Thống kê</h2>
          <ul className="stats">
            <li><span className="stat-value">{stats.total}</span> hồ sơ</li>
            <li><span className="stat-value">{stats.applicants}</span> ứng viên</li>
            <li><span className="stat-value">{stats.submitted}</span> chờ duyệt</li>
            <li><span className="stat-value">{stats.shortlisted}</span> đạt vòng hồ sơ</li>
            <li><span className="stat-value">{stats.rejected}</span> không đạt</li>
          </ul>
        </section>

        <section className="panel" aria-labelledby="list-title">
          <h2 id="list-title">Danh sách hồ sơ</h2>
          <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
            <Field id="f-search" label="Tìm kiếm" type="search" placeholder="Tên, MSSV, e-mail hoặc A01" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Field id="f-position" label="Vị trí" as="select" value={position} onChange={(e) => setParam('position', e.target.value)}>
              <option value="">Tất cả vị trí</option>
              {positions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Field>
            <Field id="f-status" label="Trạng thái" as="select" value={status} onChange={(e) => setParam('status', e.target.value)}>
              <option value="">Tất cả trạng thái</option>
              <option value="submitted">Chờ duyệt</option>
              <option value="shortlisted">Đạt vòng hồ sơ</option>
              <option value="rejected">Không đạt</option>
            </Field>
            <Field id="f-sort" label="Sắp xếp" as="select" value={sort} onChange={(e) => setParam('sort', e.target.value === 'newest' ? '' : e.target.value)}>
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </Field>
          </form>

          <div className="toolbar">
            <p aria-live="polite">
              {filtered.length === 0 ? 'Không có hồ sơ nào để hiển thị.' : `Đang hiện ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + shown.length} trên ${filtered.length}`}
              {filtered.length !== items.length ? ` (lọc từ ${items.length})` : ''}
            </p>
            <button type="button" onClick={exportCsv} disabled={filtered.length === 0}>
              Xuất CSV
            </button>
          </div>

          {items.length === 0 ? (
            <Empty>
              <p>Chưa có hồ sơ nào. Hồ sơ sẽ hiện ở đây khi sinh viên ứng tuyển.</p>
            </Empty>
          ) : filtered.length === 0 ? (
            <Empty>
              <p>Không có hồ sơ nào khớp bộ lọc.</p>
              <p><Link to="?">Xoá bộ lọc</Link></p>
            </Empty>
          ) : (
            <div className="table-wrap" role="region" aria-labelledby="list-title" tabIndex={0}>
              <table>
                <caption className="visually-hidden">Danh sách hồ sơ, trang {page} / {pages}</caption>
                <thead>
                  <tr>
                    <th scope="col">Mã hồ sơ</th>
                    <th scope="col">Ứng viên</th>
                    <th scope="col">Vị trí</th>
                    <th scope="col">Ngày nộp</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col"><span className="visually-hidden">Thao tác</span></th>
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
                      <td><Badge status={a.status}>{STATUS_LABEL[a.status]}</Badge></td>
                      <td>
                        <Link className="button-link small" to={linkWith({ open: a.id })} aria-current={a.id === open ? 'true' : undefined}>
                          Xem<span className="visually-hidden"> hồ sơ {a.id}</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 ? (
            <nav className="pagination" aria-label="Trang danh sách hồ sơ">
              {page > 1 ? <Link className="button-link secondary" to={linkWith({ page: page - 1 })}>Trang trước</Link> : null}
              <p>Trang {page} / {pages}</p>
              {page < pages ? <Link className="button-link secondary" to={linkWith({ page: page + 1 })}>Trang sau</Link> : null}
            </nav>
          ) : null}
        </section>

        <section className="panel" aria-labelledby="next-title">
          <h2 id="next-title">Bước tiếp theo</h2>
          {stats.shortlisted > 0 ? (
            <p>
              <Link className="button-link" to="/executive/schedule">Tiếp tục xếp lịch phỏng vấn</Link>
            </p>
          ) : (
            <p>Cho ít nhất một hồ sơ đạt vòng hồ sơ để tiếp tục xếp lịch phỏng vấn.</p>
          )}
        </section>
      </div>

      {open ? (
        <Drawer
          key={open}
          id={open}
          closeTo={linkWith({ open: '' })}
          locked={confirmed}
          onChanged={(app) => setItems((list) => list.map((a) => (a.id === app.id ? { ...a, status: app.status, interview: app.interview, result: app.result } : a)))}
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
          Hồ sơ {id}
        </h2>
        <Link className="button-link secondary" to={closeTo}>
          Đóng<span className="visually-hidden"> hồ sơ {id}</span>
        </Link>
      </div>
      <Loadable res={res} what={`hồ sơ ${id}`}>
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
        const { application } = await request(`/api/applications/${app.id}/status`, { method: 'PATCH', body: { status } });
        onSaved(application);
        setMessage({ kind: 'success', text: `${application.id} chuyển sang «${STATUS_LABEL[application.status]}». Các hồ sơ khác không thay đổi.` });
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
      setNoteError('Ghi chú tối đa 1000 ký tự.');
      return;
    }
    setNoteError('');
    await noteAction.run(async () => {
      try {
        const { application } = await request(`/api/applications/${app.id}/note`, { method: 'PUT', body: { note } });
        onSaved(application);
        setNote(application.note);
        setMessage({ kind: 'success', text: 'Đã lưu ghi chú nội bộ.' });
      } catch (ex) {
        if (ex.status === 400) setNoteError(ex.details.note || ex.message);
        else setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  return (
    <div className="drawer-body">
      <p>
        <Badge status={app.status}>{STATUS_LABEL[app.status]}</Badge> {app.position.title} · {app.position.department}
      </p>
      <dl className="facts compact">
        <div><dt>Ứng viên</dt><dd>{app.applicant.name}</dd></div>
        <div><dt>MSSV</dt><dd>{app.applicant.studentId}</dd></div>
        <div><dt>E-mail</dt><dd>{app.applicant.email}</dd></div>
        <div><dt>Số điện thoại</dt><dd>{app.phone}</dd></div>
        <div><dt>Khoa</dt><dd>{app.faculty}</dd></div>
        <div><dt>Ngày nộp</dt><dd>{formatMoment(app.submittedAt)}</dd></div>
        <div>
          <dt>Có thể phỏng vấn</dt>
          <dd>{app.availability.length ? app.availability.map((s) => `${s.start}–${s.end}`).join(', ') : 'Chưa chọn khung giờ.'}</dd>
        </div>
        {app.interview ? (
          <div><dt>Phỏng vấn</dt><dd>{formatDate(app.interview.date)}, {app.interview.start}–{app.interview.end}, {app.interview.room}</dd></div>
        ) : null}
      </dl>

      <h3>Thư động lực</h3>
      <p className="statement">{app.statement}</p>

      <h3>CV</h3>
      <CvViewer applicationId={app.id} fileName={app.cv.fileName} />

      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>

      <form className="form" onSubmit={saveNote} noValidate>
        <h3>Ghi chú nội bộ</h3>
        <Field
          id="note"
          name="note"
          label="Ghi chú cho ban tuyển dụng (ứng viên và người phỏng vấn không bao giờ thấy)"
          hint={`${note.length} / 1000 ký tự`}
          as="textarea"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={noteError}
          disabled={locked}
        />
        <div className="actions">
          <button type="submit" disabled={locked || noteAction.busy}>
            {noteAction.busy ? 'Đang lưu…' : 'Lưu ghi chú'}
          </button>
        </div>
      </form>

      <h3>Quyết định vòng hồ sơ</h3>
      {locked ? <p className="notice">Lịch phỏng vấn đã chốt: không thể đổi quyết định vòng hồ sơ.</p> : null}
      <div className="actions">
        <button type="button" className="primary" onClick={() => decide('shortlisted')} disabled={locked || decision.busy || app.status === 'shortlisted'}>
          Cho đạt vòng hồ sơ
        </button>
        <button type="button" className="danger" onClick={() => decide('rejected')} disabled={locked || decision.busy || app.status === 'rejected'}>
          Loại hồ sơ
        </button>
      </div>
      {!locked && app.status !== 'submitted' ? (
        <p className="muted">Bạn có thể đổi quyết định cho đến khi lịch được chốt.</p>
      ) : null}
    </div>
  );
}
