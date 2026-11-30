import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { focusFirstError, hasErrors, TIME, toMin } from '../../lib/validate.js';
import { ChoiceGroup, Field, FieldError, FormMessage } from '../../components/Field.jsx';
import { Empty, Loadable } from '../../components/State.jsx';

// C4 — interviewers → positions, their available times, rooms, one slot duration
// (docs/api/02-setup.md).
export default function InterviewSetup() {
  useTitle('Thiết lập phỏng vấn');
  const setup = useResource('/api/interview-setup');
  const rooms = useResource('/api/rooms');
  const campaign = useResource('/api/campaign');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ban điều hành · Bước 2</p>
        <h1>Thiết lập phỏng vấn</h1>
        <p className="lead">Phân công mỗi người phỏng vấn cho các vị trí họ phụ trách và nhập giờ rảnh của họ trong ngày phỏng vấn. Chọn phòng và một thời lượng chung cho mọi buổi phỏng vấn.</p>
      </header>
      <Loadable res={[setup, rooms, campaign]} what="thiết lập phỏng vấn">
        {(s, r, c) => <SetupForm initial={s.setup} rooms={r.items} campaign={c.campaign} />}
      </Loadable>
    </div>
  );
}

const toForm = (s) => ({
  slotDuration: String(s.slotDuration),
  roomIds: [...s.roomIds],
  interviewers: s.interviewers.map((i) => ({ ...i, availability: i.availability.map((a) => ({ ...a })) })),
});

const okTime = (t) => TIME.test(t) && toMin(t) >= 7 * 60 && toMin(t) <= 20 * 60;

/** The interviewers sent to the API (the ones given a position or a time) and their index in the form. */
function included(v) {
  return v.interviewers.map((iv, formIndex) => ({ iv, formIndex })).filter(({ iv }) => iv.positionIds.length > 0 || iv.availability.length > 0);
}

/** Errors keyed like the API's details (interviewers[k] = k-th interviewer sent). */
function validate(v) {
  const e = {};
  if (!['15', '20', '30'].includes(v.slotDuration)) e.slotDuration = 'Chọn 15, 20 hoặc 30 phút.';
  if (v.roomIds.length === 0) e.roomIds = 'Chọn ít nhất một phòng.';
  included(v).forEach(({ iv }, k) => {
    const at = `interviewers[${k}]`;
    if (iv.positionIds.length === 0) e[`${at}.positionIds`] = 'Chọn ít nhất một vị trí.';
    iv.availability.forEach((r, j) => {
      const rat = `${at}.availability[${j}]`;
      if (!okTime(r.start)) e[`${rat}.start`] = 'Nhập giờ trong khoảng 07:00–20:00.';
      if (!okTime(r.end)) e[`${rat}.end`] = 'Nhập giờ trong khoảng 07:00–20:00.';
      else if (okTime(r.start) && toMin(r.end) <= toMin(r.start)) e[`${rat}.end`] = 'Giờ kết thúc phải sau giờ bắt đầu.';
    });
  });
  return e;
}

function SetupForm({ initial, rooms, campaign }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [locked, setLocked] = useState(initial.locked);
  const [values, setValues] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState(null);
  const positions = campaign.departments.flatMap((d) => d.positions.map((p) => ({ value: p.id, label: `${p.title} (${d.name})` })));

  // form index → the key the API uses for that interviewer
  const keyOf = {};
  included(values).forEach(({ formIndex }, k) => { keyOf[formIndex] = `interviewers[${k}]`; });

  const update = (fn) => {
    const next = fn(structuredClone(values));
    setValues(next);
    if (tried) setErrors(validate(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setMessage(null);
    const errs = validate(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      setMessage({ kind: 'error', text: 'Một số trường cần sửa. Chưa có gì được lưu.' });
      focusFirstError(errs);
      return;
    }
    const body = {
      slotDuration: Number(values.slotDuration),
      roomIds: values.roomIds,
      interviewers: included(values).map(({ iv }) => ({ id: iv.id, positionIds: iv.positionIds, availability: iv.availability })),
    };
    await run(async () => {
      try {
        const { setup } = await request('/api/interview-setup', { method: 'PUT', body });
        setValues(toForm(setup));
        setLocked(setup.locked);
        setErrors({});
        setMessage({ kind: 'success', text: 'Đã lưu thiết lập phỏng vấn.' });
      } catch (ex) {
        if (ex.status === 400) {
          setErrors(ex.details);
          setMessage({ kind: 'error', text: ex.message });
          focusFirstError(ex.details);
        } else {
          if (ex.code === 'CAMPAIGN_LOCKED') setLocked(true);
          setMessage({ kind: 'error', text: ex.message });
        }
      }
    });
  };

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {locked ? <p className="notice">Lịch phỏng vấn đã chốt: thiết lập chỉ còn xem được, không sửa được.</p> : null}
      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>
      <fieldset className="plain" disabled={locked}>
        <legend className="visually-hidden">Thiết lập phỏng vấn</legend>

        <section className="panel" aria-labelledby="general-title">
          <h2 id="general-title">Ngày, thời lượng và phòng phỏng vấn</h2>
          <p>
            Ngày phỏng vấn: <strong>{formatDate(initial.interviewDate)}</strong> (đặt trong thiết lập chiến dịch).
          </p>
          <ChoiceGroup
            id="setup-duration"
            name="slotDuration"
            legend="Thời lượng mỗi buổi phỏng vấn"
            type="radio"
            inline
            options={[{ value: '15', label: '15 phút' }, { value: '20', label: '20 phút' }, { value: '30', label: '30 phút' }]}
            value={values.slotDuration}
            onChange={(v) => update((x) => ({ ...x, slotDuration: v }))}
            error={errors.slotDuration}
          />
          {rooms.length === 0 ? (
            <Empty>
              <p>Câu lạc bộ chưa có phòng nào trong danh sách.</p>
            </Empty>
          ) : (
            <ChoiceGroup
              id="setup-rooms"
              name="roomIds"
              legend="Phòng dùng cho chiến dịch này"
              hint="Mỗi phòng chỉ có một buổi phỏng vấn cùng lúc."
              options={rooms.map((r) => ({ value: r.id, label: r.name }))}
              value={values.roomIds}
              onChange={(v) => update((x) => ({ ...x, roomIds: v }))}
              error={errors.roomIds}
            />
          )}
        </section>

        <section className="panel" aria-labelledby="interviewers-title">
          <h2 id="interviewers-title">Người phỏng vấn</h2>
          {values.interviewers.length === 0 ? (
            <Empty>
              <p>Chưa có tài khoản người phỏng vấn nào.</p>
            </Empty>
          ) : null}
          {positions.length === 0 && values.interviewers.length > 0 ? (
            <p className="notice">Chiến dịch chưa có vị trí nên chưa thể phân công người phỏng vấn.</p>
          ) : null}
          {values.interviewers.map((iv, i) => {
            const key = keyOf[i] || `unsent[${i}]`;
            return (
              <fieldset className="row-group" key={iv.id}>
                <legend>{iv.name}</legend>
                <ChoiceGroup
                  id={`iv${i}-positions`}
                  name={`${key}.positionIds`}
                  legend="Phỏng vấn cho vị trí"
                  inline
                  options={positions}
                  value={iv.positionIds}
                  onChange={(v) => update((x) => { x.interviewers[i].positionIds = v; return x; })}
                  error={errors[`${key}.positionIds`]}
                />
                <h3 className="small-heading">Giờ rảnh trong ngày phỏng vấn</h3>
                {iv.availability.length === 0 ? <p className="muted">Chưa nhập giờ rảnh.</p> : null}
                {iv.availability.map((r, j) => (
                  <div className="time-row" key={`${iv.id}-${j}`}>
                    <Field id={`iv${i}-a${j}-start`} name={`${key}.availability[${j}].start`} label={`Từ (khoảng ${j + 1})`} type="time" step="300" value={r.start} onChange={(e) => update((x) => { x.interviewers[i].availability[j].start = e.target.value; return x; })} error={errors[`${key}.availability[${j}].start`]} />
                    <Field id={`iv${i}-a${j}-end`} name={`${key}.availability[${j}].end`} label={`Đến (khoảng ${j + 1})`} type="time" step="300" value={r.end} onChange={(e) => update((x) => { x.interviewers[i].availability[j].end = e.target.value; return x; })} error={errors[`${key}.availability[${j}].end`]} />
                    <button type="button" className="danger" onClick={() => update((x) => { x.interviewers[i].availability.splice(j, 1); return x; })}>
                      Xoá khoảng {j + 1}
                    </button>
                  </div>
                ))}
                <FieldError id={`iv${i}-availability`} error={errors[`${key}.availability`]} />
                <div className="actions">
                  <button type="button" onClick={() => update((x) => { x.interviewers[i].availability.push({ start: '', end: '' }); return x; })}>
                    Thêm khoảng giờ cho {iv.name}
                  </button>
                </div>
              </fieldset>
            );
          })}
        </section>

        <div className="actions sticky-actions">
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Đang lưu…' : 'Lưu thiết lập'}
          </button>
          <Link className="button-link secondary" to="/executive/applications">
            Đến trang duyệt hồ sơ
          </Link>
        </div>
      </fieldset>
    </form>
  );
}
