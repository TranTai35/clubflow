import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, PHASE_LABEL, plural, STATUS_LABEL } from '../../lib/format.js';
import { downloadText, toCsv } from '../../lib/csv.js';
import { focusFirstError, hasErrors, TIME, toMin, toTime } from '../../lib/validate.js';
import { Field, FormMessage } from '../../components/Field.jsx';
import { Badge, Empty, Loadable } from '../../components/State.jsx';

// C8 — generate and adjust the draft; C9 — approve and confirm it
// (docs/api/05-schedule.md). Every count is computed from the rows the API returns.
export default function Scheduling() {
  useTitle('Xếp lịch phỏng vấn');
  const schedule = useResource('/api/schedule');
  const setup = useResource('/api/interview-setup');
  const rooms = useResource('/api/rooms');
  const campaign = useResource('/api/campaign/draft');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ban điều hành · Bước 4</p>
        <h1>Xếp lịch phỏng vấn</h1>
        <p className="lead">Chỉ hồ sơ đạt vòng hồ sơ mới được xếp lịch. Tạo lịch nháp, xử lý mọi dòng «Chưa xếp» và «Xung đột», lưu lại, rồi duyệt và chốt.</p>
      </header>
      <Loadable res={[schedule, setup, rooms, campaign]} what="lịch phỏng vấn">
        {(s, st, r, c) => (
          <Board
            schedule={s.schedule}
            setSchedule={(next) => schedule.setData({ schedule: next })}
            setup={st.setup}
            rooms={r.items}
            campaign={c.campaign}
            setPhase={(phase) => campaign.setData((d) => ({ campaign: { ...d.campaign, phase } }))}
          />
        )}
      </Loadable>
    </div>
  );
}

function defaultWindow(setup) {
  const ranges = setup.interviewers.flatMap((i) => i.availability);
  if (!ranges.length) return { windowStart: '', windowEnd: '' };
  return {
    windowStart: toTime(Math.min(...ranges.map((r) => toMin(r.start)))),
    windowEnd: toTime(Math.max(...ranges.map((r) => toMin(r.end)))),
  };
}

function validateParams(v) {
  const e = {};
  if (!v.date) e.date = 'Chọn ngày phỏng vấn.';
  if (!TIME.test(v.windowStart)) e.windowStart = 'Nhập giờ trong khoảng 07:00–20:00.';
  if (!TIME.test(v.windowEnd)) e.windowEnd = 'Nhập giờ trong khoảng 07:00–20:00.';
  else if (!e.windowStart && toMin(v.windowEnd) <= toMin(v.windowStart)) e.windowEnd = 'Giờ kết thúc phải sau giờ bắt đầu.';
  else if (!e.windowStart && toMin(v.windowEnd) - toMin(v.windowStart) < Number(v.duration)) e.windowEnd = 'Khung giờ phải dài ít nhất bằng một buổi phỏng vấn.';
  if (!['15', '20', '30'].includes(v.duration)) e.duration = 'Chọn 15, 20 hoặc 30 phút.';
  return e;
}

function Board({ schedule, setSchedule: storeSchedule, setup, rooms, campaign, setPhase }) {
  const request = useRequest();
  const action = useAction();
  const confirmed = schedule.status === 'confirmed';
  const rows = schedule.rows;
  const counts = useMemo(() => ({
    total: rows.length,
    proposed: rows.filter((r) => r.status === 'proposed').length,
    unassigned: rows.filter((r) => r.status === 'unassigned').length,
    conflict: rows.filter((r) => r.status === 'conflict').length,
  }), [rows]);

  const [params, setParams] = useState(() => ({
    date: schedule.parameters?.date || setup.interviewDate || '',
    ...(schedule.parameters ? { windowStart: schedule.parameters.windowStart, windowEnd: schedule.parameters.windowEnd } : defaultWindow(setup)),
    duration: String(schedule.parameters?.duration || setup.slotDuration || ''),
  }));
  const [paramErrors, setParamErrors] = useState({});
  const [paramsTried, setParamsTried] = useState(false);
  const [message, setMessage] = useState(null);
  const [blockers, setBlockers] = useState(null); // details of a refused confirmation
  const [editing, setEditing] = useState(null); // applicationId
  const editRef = useRef(null);
  // any new answer from the API replaces the draft on screen; an old refusal no longer applies
  const setSchedule = (next) => {
    storeSchedule(next);
    setBlockers(null);
  };

  const changeParam = (k) => (e) => {
    const next = { ...params, [k]: e.target.value };
    setParams(next);
    if (paramsTried) setParamErrors(validateParams(next));
  };

  const call = async (fn, success) => {
    if (action.busy) return;
    setMessage(null);
    await action.run(async () => {
      try {
        const data = await fn();
        if (data?.schedule) setSchedule(data.schedule);
        if (success) setMessage({ kind: 'success', text: typeof success === 'function' ? success(data) : success });
        return data;
      } catch (e) {
        setMessage({ kind: 'error', text: e.message });
        throw e;
      }
    }).catch(() => {});
  };

  const generate = async (e) => {
    e.preventDefault();
    setParamsTried(true);
    const errs = validateParams(params);
    setParamErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    if (action.busy) return;
    setMessage(null);
    setBlockers(null);
    setEditing(null);
    await action.run(async () => {
      try {
        const data = await request('/api/schedule/generate', { method: 'POST', body: { ...params, duration: Number(params.duration) } });
        setSchedule(data.schedule);
        const r = data.schedule.rows;
        setMessage({ kind: 'success', text: `Đã tạo lịch nháp: ${plural(r.length, 'hồ sơ')} — ${r.filter((x) => x.status === 'proposed').length} đề xuất, ${r.filter((x) => x.status === 'unassigned').length} chưa xếp, ${r.filter((x) => x.status === 'conflict').length} xung đột.` });
      } catch (ex) {
        if (ex.status === 400) {
          setParamErrors(ex.details);
          focusFirstError(ex.details);
        }
        setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  const resolve = (id) => call(() => request(`/api/schedule/rows/${id}/resolve`, { method: 'POST' }), (d) => {
    const row = d.schedule.rows.find((x) => x.applicationId === id);
    return `Đã chuyển ${id} sang ${row.start}–${row.end}, người phỏng vấn ${row.interviewer?.name}, ${row.room?.name}.`;
  });
  const save = () => call(() => request('/api/schedule/save', { method: 'POST' }), (d) => `Đã lưu lịch nháp lúc ${formatMoment(d.schedule.savedAt)}.`);
  const closeApplications = () => call(async () => {
    const { campaign: c } = await request('/api/campaign/close', { method: 'POST' });
    setPhase(c.phase);
    return null;
  }, 'Đã đóng nhận hồ sơ.');

  const confirm = async () => {
    if (action.busy) return;
    setMessage(null);
    setBlockers(null);
    await action.run(async () => {
      try {
        const data = await request('/api/schedule/confirm', { method: 'POST' });
        setSchedule(data.schedule);
        setPhase('confirmed');
        setEditing(null);
        setMessage({ kind: 'success', text: 'Đã chốt lịch. Ứng viên và người phỏng vấn giờ đã thấy lịch của mình.' });
      } catch (e) {
        if (e.code === 'SCHEDULE_NOT_READY') setBlockers(e.details);
        setMessage({ kind: 'error', text: e.message });
      }
    });
  };

  const exportCsv = () => {
    const csv = toCsv(rows, [
      { label: 'Mã hồ sơ', value: (r) => r.applicationId },
      { label: 'Ứng viên', value: (r) => r.applicant.name },
      { label: 'Vị trí', value: (r) => r.position.title },
      { label: 'Ngày', value: () => schedule.parameters?.date },
      { label: 'Bắt đầu', value: (r) => r.start },
      { label: 'Kết thúc', value: (r) => r.end },
      { label: 'Người phỏng vấn', value: (r) => r.interviewer?.name },
      { label: 'Phòng', value: (r) => r.room?.name },
      { label: 'Trạng thái', value: (r) => STATUS_LABEL[r.status] },
      { label: 'Lý do', value: (r) => r.reason },
    ]);
    downloadText(`clubflow-lich-phong-van-${schedule.status}.csv`, csv);
  };

  const startEdit = (id) => {
    setEditing(id);
    requestAnimationFrame(() => editRef.current?.focus());
  };

  return (
    <>
      <section className="panel status-bar" aria-labelledby="sched-status">
        <h2 id="sched-status">
          Trạng thái lịch: <Badge status={schedule.status}>{STATUS_LABEL[schedule.status]}</Badge>
        </h2>
        <p>
          Chiến dịch: {campaign.name} · <span className={`phase phase-${campaign.phase}`}>{PHASE_LABEL[campaign.phase]}</span> · ngày phỏng vấn{' '}
          {formatDate(campaign.interviewDate)}.
        </p>
        {confirmed ? (
          <p className="notice">
            Đã chốt lúc {formatMoment(schedule.confirmedAt)}. Chiến dịch, hồ sơ và lịch này chỉ còn xem được: không thể sửa hay tạo lại lịch.
          </p>
        ) : schedule.status === 'draft' ? (
          <p>{schedule.hasUnsavedChanges ? 'Lịch nháp có thay đổi chưa lưu.' : `Đã lưu lịch nháp lúc ${formatMoment(schedule.savedAt)}.`}</p>
        ) : null}
      </section>

      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>

      <section className="panel" aria-labelledby="params-title">
        <h2 id="params-title">Tạo lịch nháp</h2>
        <form className="form" onSubmit={generate} noValidate>
          <fieldset className="plain" disabled={confirmed}>
            <legend className="visually-hidden">Thông số xếp lịch</legend>
            <div className="fields four">
              <Field id="p-date" name="date" label="Ngày phỏng vấn" type="date" value={params.date} onChange={changeParam('date')} error={paramErrors.date} />
              <Field id="p-start" name="windowStart" label="Từ giờ" type="time" step="300" value={params.windowStart} onChange={changeParam('windowStart')} error={paramErrors.windowStart} />
              <Field id="p-end" name="windowEnd" label="Đến giờ" type="time" step="300" value={params.windowEnd} onChange={changeParam('windowEnd')} error={paramErrors.windowEnd} />
              <Field id="p-duration" name="duration" label="Thời lượng mỗi buổi" as="select" value={params.duration} onChange={changeParam('duration')} error={paramErrors.duration}>
                <option value="">Chọn</option>
                <option value="15">15 phút</option>
                <option value="20">20 phút</option>
                <option value="30">30 phút</option>
              </Field>
            </div>
            <div className="actions">
              <button type="submit" className="primary" disabled={confirmed || action.busy}>
                {schedule.status === 'none' ? 'Tạo lịch nháp' : 'Tạo lại lịch nháp'}
              </button>
            </div>
            {schedule.status === 'draft' ? <p className="muted">Tạo lại sẽ thay thế lịch nháp hiện tại, kể cả các chỉnh sửa tay.</p> : null}
          </fieldset>
        </form>
      </section>

      {schedule.status === 'none' ? (
        <Empty>
          <p>Chưa có lịch nháp. Chọn ngày, khung giờ và thời lượng, rồi tạo lịch nháp.</p>
        </Empty>
      ) : (
        <section className="panel" aria-labelledby="draft-title">
          <h2 id="draft-title">{confirmed ? 'Lịch đã chốt' : 'Lịch nháp'}</h2>
          <ul className="stats" aria-label="Số dòng theo trạng thái">
            <li><span className="stat-value">{counts.total}</span> hồ sơ</li>
            <li><span className="stat-value">{counts.proposed}</span> đề xuất</li>
            <li><span className="stat-value">{counts.unassigned}</span> chưa xếp</li>
            <li><span className="stat-value">{counts.conflict}</span> xung đột</li>
          </ul>

          {counts.conflict > 0 ? (
            <div className="notice warning">
              <h3>Xung đột lịch</h3>
              <ul>
                {rows.filter((r) => r.status === 'conflict').map((r) => (
                  <li key={r.applicationId}><strong>{r.applicationId}</strong>: {r.reason}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {editing ? (
            <RowEditor
              key={editing}
              headingRef={editRef}
              row={rows.find((r) => r.applicationId === editing)}
              schedule={schedule}
              setup={setup}
              rooms={rooms}
              onDone={(next, text) => {
                setSchedule(next);
                setEditing(null);
                setMessage({ kind: 'success', text });
              }}
              onCancel={() => setEditing(null)}
            />
          ) : null}

          {rows.length === 0 ? (
            <Empty>
              <p>Lịch nháp chưa có dòng nào: chưa có hồ sơ nào đạt vòng hồ sơ.</p>
            </Empty>
          ) : (
            <div className="table-wrap" role="region" aria-labelledby="draft-title" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Hồ sơ</th>
                    <th scope="col">Vị trí</th>
                    <th scope="col">Giờ</th>
                    <th scope="col">Người phỏng vấn</th>
                    <th scope="col">Phòng</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col"><span className="visually-hidden">Thao tác</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.applicationId} className={`row-${r.status}`}>
                      <td>
                        <strong>{r.applicationId}</strong>
                        <span className="block">{r.applicant.name}</span>
                      </td>
                      <td>{r.position.title}</td>
                      <td>{r.start ? `${r.start}–${r.end}` : '—'}</td>
                      <td>{r.interviewer?.name ?? '—'}</td>
                      <td>{r.room?.name ?? '—'}</td>
                      <td>
                        <Badge status={r.status}>{STATUS_LABEL[r.status]}</Badge>
                        {r.reason ? <span className="block reason">{r.reason}</span> : null}
                      </td>
                      <td className="row-actions">
                        {confirmed ? null : r.status === 'unassigned' ? (
                          <button type="button" className="small" onClick={() => startEdit(r.applicationId)} disabled={action.busy}>
                            + Xếp lịch<span className="visually-hidden"> cho {r.applicationId}</span>
                          </button>
                        ) : (
                          <>
                            {r.status === 'conflict' ? (
                              <button type="button" className="small warning" onClick={() => resolve(r.applicationId)} disabled={action.busy}>
                                Giải quyết<span className="visually-hidden"> {r.applicationId}</span>
                              </button>
                            ) : null}
                            <button type="button" className="small" onClick={() => startEdit(r.applicationId)} disabled={action.busy}>
                              Sửa<span className="visually-hidden"> {r.applicationId}</span>
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="actions">
            {!confirmed ? (
              <button type="button" onClick={save} disabled={action.busy}>
                Lưu thay đổi
              </button>
            ) : null}
            <button type="button" onClick={exportCsv} disabled={rows.length === 0}>
              Xuất bảng lịch
            </button>
          </div>
        </section>
      )}

      {schedule.status === 'draft' ? (
        <section className="panel" aria-labelledby="confirm-title">
          <h2 id="confirm-title">Duyệt và chốt lịch</h2>
          <p>Khi chốt, chiến dịch, hồ sơ và lịch sẽ chỉ còn xem được, và mỗi ứng viên, người phỏng vấn sẽ thấy lịch của mình.</p>
          <ul className="checklist">
            <li className={campaign.phase === 'open' ? 'todo' : 'done'}>
              Đã đóng nhận hồ sơ: {campaign.phase === 'open' ? 'chưa — vẫn đang nhận hồ sơ.' : 'rồi.'}
              {campaign.phase === 'open' ? (
                <button type="button" className="small" onClick={closeApplications} disabled={action.busy}>
                  Đóng nhận hồ sơ
                </button>
              ) : null}
            </li>
            <li className={counts.unassigned ? 'todo' : 'done'}>Hồ sơ chưa xếp: {counts.unassigned}.</li>
            <li className={counts.conflict ? 'todo' : 'done'}>Hồ sơ bị xung đột: {counts.conflict}.</li>
            <li className="done">Buổi phỏng vấn đề xuất: {counts.proposed} / {counts.total}.</li>
          </ul>
          {blockers ? (
            <div className="form-message error" role="alert">
              <p><strong>Không thể chốt lịch.</strong> Cần xử lý trước:</p>
              <ul>
                {Object.entries(blockers).map(([k, v]) => (
                  <li key={k}><strong>{k === 'campaign' ? 'Chiến dịch' : k}</strong>: {v}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="actions">
            <button type="button" className="primary" onClick={confirm} disabled={action.busy}>
              Duyệt &amp; chốt lịch
            </button>
          </div>
        </section>
      ) : null}

      {confirmed ? (
        <p>
          <Link className="button-link" to="/executive/results">Đến trang kết quả phỏng vấn</Link>
        </p>
      ) : null}
    </>
  );
}

function RowEditor({ row, schedule, setup, rooms, onDone, onCancel, headingRef }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const p = schedule.parameters;
  const qualified = setup.interviewers.filter((i) => i.positionIds.includes(row.position.id));
  const campaignRooms = rooms.filter((r) => setup.roomIds.includes(r.id));
  const times = [];
  for (let t = toMin(p.windowStart); t + p.duration <= toMin(p.windowEnd); t += p.duration) times.push(toTime(t));
  if (row.start && !times.includes(row.start)) times.unshift(row.start);

  const [values, setValues] = useState({
    start: row.start || '',
    interviewerId: row.interviewer?.id || (qualified.length === 1 ? qualified[0].id : ''),
    roomId: row.room?.id || '',
  });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');
  const check = (v) => {
    const e = {};
    if (!v.start) e.start = 'Chọn giờ bắt đầu.';
    if (!v.interviewerId) e.interviewerId = 'Chọn người phỏng vấn.';
    if (!v.roomId) e.roomId = 'Chọn phòng.';
    return e;
  };
  const change = (k) => (e) => {
    const next = { ...values, [k]: e.target.value };
    setValues(next);
    if (tried) setErrors(check(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFormError('');
    const errs = check(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    await run(async () => {
      try {
        const { schedule: next } = await request(`/api/schedule/rows/${row.applicationId}`, { method: 'PUT', body: values });
        const r = next.rows.find((x) => x.applicationId === row.applicationId);
        onDone(next, r.status === 'conflict'
          ? `Đã lưu ${row.applicationId}, nhưng đang xung đột: ${r.reason}`
          : `${row.applicationId} giờ là ${r.start}–${r.end}, người phỏng vấn ${r.interviewer?.name}, ${r.room?.name}.`);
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
    <form className="row-editor" onSubmit={onSubmit} noValidate aria-labelledby="edit-title">
      <h3 id="edit-title" ref={headingRef} tabIndex={-1}>
        {row.status === 'unassigned' ? 'Xếp lịch cho' : 'Sửa'} {row.applicationId} · {row.applicant.name} · {row.position.title}
      </h3>
      {row.reason ? <p className="muted">Hiện tại: {row.reason}</p> : null}
      <FormMessage>{formError}</FormMessage>
      <div className="fields three">
        <Field id="e-start" name="start" label={`Giờ bắt đầu (${p.duration} phút)`} as="select" value={values.start} onChange={change('start')} error={errors.start}>
          <option value="">Chọn giờ</option>
          {times.map((t) => <option key={t} value={t}>{t}–{toTime(toMin(t) + p.duration)}</option>)}
        </Field>
        <Field id="e-interviewer" name="interviewerId" label="Người phỏng vấn" as="select" value={values.interviewerId} onChange={change('interviewerId')} error={errors.interviewerId}>
          <option value="">Chọn người phỏng vấn</option>
          {qualified.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} ({i.availability.map((a) => `${a.start}–${a.end}`).join(', ') || 'chưa có giờ rảnh'})
            </option>
          ))}
        </Field>
        <Field id="e-room" name="roomId" label="Phòng" as="select" value={values.roomId} onChange={change('roomId')} error={errors.roomId}>
          <option value="">Chọn phòng</option>
          {campaignRooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Field>
      </div>
      {qualified.length === 0 ? <p className="notice">Chưa có người phỏng vấn nào phụ trách {row.position.title}. Hãy thêm trong Thiết lập phỏng vấn.</p> : null}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Đang kiểm tra…' : 'Lưu lịch'}
        </button>
        <button type="button" onClick={onCancel}>
          Huỷ
        </button>
      </div>
    </form>
  );
}
