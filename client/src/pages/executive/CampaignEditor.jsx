import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatMoment, PHASE_LABEL } from '../../lib/format.js';
import {
  focusFirstError, hasErrors, quotaValue, validateCampaignDraft, validateCampaignPublish,
} from '../../lib/validate.js';
import { Field, FieldError, FormMessage } from '../../components/Field.jsx';
import { Loadable } from '../../components/State.jsx';
import CampaignView from '../../components/CampaignView.jsx';

// C3 — create the campaign: Save as Draft, Preview Campaign, Publish Campaign
// (docs/api/04-campaign.md). Also closes applications, which C9 needs.
export default function CampaignEditor() {
  useTitle('Thiết lập chiến dịch');
  const res = useResource('/api/campaign/draft');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ban điều hành · Bước 1</p>
        <h1>Thiết lập chiến dịch</h1>
        <p className="lead">
          Sinh viên chỉ thấy bản đã công bố. «Lưu nháp» giữ các thay đổi chưa xong; «Công bố chiến dịch» kiểm tra mọi trường và ngày rồi mới công bố.
        </p>
      </header>
      <Loadable res={res} what="bản nháp chiến dịch">
        {({ campaign }) => <CampaignForm key={campaign.publishedAt} initial={campaign} />}
      </Loadable>
    </div>
  );
}

const toForm = (c) => ({
  name: c.name ?? '',
  hostClub: c.hostClub ?? '',
  description: c.description ?? '',
  opensOn: c.opensOn ?? '',
  closesOn: c.closesOn ?? '',
  interviewDate: c.interviewDate ?? '',
  instructions: c.instructions ?? '',
  departments: (c.departments ?? []).map((d) => ({
    id: d.id ?? null,
    name: d.name ?? '',
    positions: (d.positions ?? []).map((p) => ({
      id: p.id ?? null,
      title: p.title ?? '',
      quota: p.quota == null ? '' : String(p.quota),
      description: p.description ?? '',
      requirements: p.requirements ?? '',
    })),
  })),
});

const toBody = (v) => ({
  ...v,
  departments: v.departments.map((d) => ({
    ...d,
    positions: d.positions.map((p) => {
      const q = quotaValue(p.quota);
      return { ...p, quota: Number.isNaN(q) ? p.quota : q };
    }),
  })),
});

const emptyPosition = () => ({ id: null, title: '', quota: '', description: '', requirements: '' });
const emptyDepartment = () => ({ id: null, name: '', positions: [emptyPosition()] });

function CampaignForm({ initial }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [meta, setMeta] = useState({
    phase: initial.phase,
    publishedAt: initial.publishedAt,
    draftSavedAt: initial.draftSavedAt,
    hasUnpublishedChanges: initial.hasUnpublishedChanges,
  });
  const [values, setValues] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [mode, setMode] = useState(null); // which check runs on change: 'draft' | 'publish'
  const [message, setMessage] = useState(null); // { kind, text }
  const [preview, setPreview] = useState(false);
  const locked = meta.phase === 'confirmed';

  const recheck = (next) => {
    if (mode === 'publish') setErrors(validateCampaignPublish(next));
    else if (mode === 'draft') setErrors(validateCampaignDraft(next));
  };
  const update = (fn) => {
    const next = fn(structuredClone(values));
    setValues(next);
    recheck(next);
  };
  const setField = (k) => (e) => update((v) => ({ ...v, [k]: e.target.value }));
  const setDept = (i, k) => (e) => update((v) => {
    v.departments[i][k] = e.target.value;
    return v;
  });
  const setPos = (i, j, k) => (e) => update((v) => {
    v.departments[i].positions[j][k] = e.target.value;
    return v;
  });

  const applyAnswer = (campaign) => {
    setMeta({ phase: campaign.phase, publishedAt: campaign.publishedAt, draftSavedAt: campaign.draftSavedAt, hasUnpublishedChanges: campaign.hasUnpublishedChanges });
    setValues(toForm(campaign)); // new rows get their ids from the API
  };

  const send = async (kind) => {
    if (busy) return;
    setMessage(null);
    setMode(kind);
    const errs = kind === 'publish' ? validateCampaignPublish(values) : validateCampaignDraft(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      setMessage({ kind: 'error', text: kind === 'publish' ? `Chưa thể công bố chiến dịch: ${Object.keys(errs).length} trường cần sửa.` : 'Một số trường cần sửa trước khi lưu.' });
      focusFirstError(errs);
      return;
    }
    await run(async () => {
      try {
        const path = kind === 'publish' ? '/api/campaign/publish' : '/api/campaign/draft';
        const { campaign } = await request(path, { method: kind === 'publish' ? 'POST' : 'PUT', body: toBody(values) });
        applyAnswer(campaign);
        setErrors({});
        setMode(null);
        setMessage({ kind: 'success', text: kind === 'publish' ? `Đã công bố lúc ${formatMoment(campaign.publishedAt)}. Sinh viên giờ thấy phiên bản này.` : `Đã lưu nháp lúc ${formatMoment(campaign.draftSavedAt)}. Sinh viên vẫn thấy bản đã công bố.` });
      } catch (e) {
        if (e.status === 400) {
          setErrors(e.details);
          setMessage({ kind: 'error', text: e.message });
          focusFirstError(e.details);
        } else if (e.code === 'POSITION_IN_USE') {
          setMessage({ kind: 'error', text: `${e.message} ${Object.values(e.details).join(' ')}` });
        } else {
          setMessage({ kind: 'error', text: e.message });
        }
      }
    });
  };

  const closeApplications = async () => {
    if (busy) return;
    setMessage(null);
    await run(async () => {
      try {
        const { campaign } = await request('/api/campaign/close', { method: 'POST' });
        setMeta((m) => ({ ...m, phase: campaign.phase }));
        setMessage({ kind: 'success', text: 'Đã đóng nhận hồ sơ. Hồ sơ mới sẽ bị từ chối; giờ có thể chốt lịch phỏng vấn.' });
      } catch (e) {
        setMessage({ kind: 'error', text: e.message });
      }
    });
  };

  const err = (k) => errors[k];

  return (
    <>
      <section className="panel status-bar" aria-labelledby="status-title">
        <h2 id="status-title">Trạng thái</h2>
        <p className={`phase phase-${meta.phase}`}>{PHASE_LABEL[meta.phase]}</p>
        <p>
          Công bố gần nhất: {formatMoment(meta.publishedAt)}.{' '}
          {meta.hasUnpublishedChanges ? `Bản nháp lưu lúc ${formatMoment(meta.draftSavedAt)} có thay đổi chưa công bố.` : 'Bản nháp giống bản đã công bố.'}
        </p>
        {meta.phase === 'open' ? (
          <div className="actions">
            <button type="button" onClick={closeApplications} disabled={busy}>
              Đóng nhận hồ sơ
            </button>
          </div>
        ) : null}
        {locked ? <p className="notice">Lịch phỏng vấn đã chốt: chiến dịch chỉ còn xem được, không sửa được.</p> : null}
      </section>

      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>

      <form className="form" onSubmit={(e) => { e.preventDefault(); send('publish'); }} noValidate>
        <fieldset className="plain" disabled={locked}>
          <legend className="visually-hidden">Chiến dịch</legend>
          <section className="panel" aria-labelledby="details-title">
            <h2 id="details-title">Thông tin chiến dịch</h2>
            <div className="fields">
              <Field id="c-name" name="name" label="Tên chiến dịch" value={values.name} onChange={setField('name')} error={err('name')} />
              <Field id="c-host" name="hostClub" label="Câu lạc bộ tổ chức" value={values.hostClub} onChange={setField('hostClub')} error={err('hostClub')} />
              <Field id="c-description" name="description" label="Mô tả" as="textarea" rows={4} className="wide" value={values.description} onChange={setField('description')} error={err('description')} />
            </div>
          </section>

          <section className="panel" aria-labelledby="dates-title">
            <h2 id="dates-title">Thời gian</h2>
            <div className="fields three">
              <Field id="c-opens" name="opensOn" label="Mở nhận hồ sơ" type="date" value={values.opensOn} onChange={setField('opensOn')} error={err('opensOn')} />
              <Field id="c-closes" name="closesOn" label="Hạn nộp hồ sơ" type="date" value={values.closesOn} onChange={setField('closesOn')} error={err('closesOn')} />
              <Field id="c-interview" name="interviewDate" label="Ngày phỏng vấn" type="date" value={values.interviewDate} onChange={setField('interviewDate')} error={err('interviewDate')} />
            </div>
            <Field id="c-instructions" name="instructions" label="Hướng dẫn ứng tuyển" as="textarea" rows={4} value={values.instructions} onChange={setField('instructions')} error={err('instructions')} />
          </section>

          <section className="panel" aria-labelledby="departments-title">
            <h2 id="departments-title">Các ban và vị trí</h2>
            <FieldError id="c-departments" error={err('departments')} />
            {values.departments.length === 0 ? (
              <p className="state state-empty">Chưa có ban nào. Hãy thêm một ban, rồi thêm các vị trí của ban đó.</p>
            ) : null}
            {values.departments.map((d, i) => (
              <fieldset className="row-group" key={d.id || `new-dep-${i}`}>
                <legend>Ban {i + 1}{d.name ? `: ${d.name}` : ''}</legend>
                <Field id={`d${i}-name`} name={`departments[${i}].name`} label="Tên ban" value={d.name} onChange={setDept(i, 'name')} error={err(`departments[${i}].name`)} />
                <FieldError id={`d${i}-positions`} error={err(`departments[${i}].positions`)} />
                {d.positions.map((p, j) => {
                  const at = `departments[${i}].positions[${j}]`;
                  return (
                    <fieldset className="row-group inner" key={p.id || `new-pos-${i}-${j}`}>
                      <legend>Vị trí {j + 1}{p.title ? `: ${p.title}` : ''}</legend>
                      <div className="fields">
                        <Field id={`d${i}p${j}-title`} name={`${at}.title`} label="Tên vị trí" value={p.title} onChange={setPos(i, j, 'title')} error={err(`${at}.title`)} />
                        <Field id={`d${i}p${j}-quota`} name={`${at}.quota`} label="Chỉ tiêu (thành viên)" type="number" min="1" max="50" step="1" inputMode="numeric" value={p.quota} onChange={setPos(i, j, 'quota')} error={err(`${at}.quota`)} />
                        <Field id={`d${i}p${j}-description`} name={`${at}.description`} label="Mô tả" as="textarea" rows={3} className="wide" value={p.description} onChange={setPos(i, j, 'description')} error={err(`${at}.description`)} />
                        <Field id={`d${i}p${j}-requirements`} name={`${at}.requirements`} label="Yêu cầu" as="textarea" rows={3} className="wide" value={p.requirements} onChange={setPos(i, j, 'requirements')} error={err(`${at}.requirements`)} />
                      </div>
                      <div className="actions">
                        <button type="button" className="danger" onClick={() => update((v) => { v.departments[i].positions.splice(j, 1); return v; })}>
                          Xoá vị trí {j + 1}
                        </button>
                      </div>
                    </fieldset>
                  );
                })}
                <div className="actions">
                  <button type="button" onClick={() => update((v) => { v.departments[i].positions.push(emptyPosition()); return v; })}>
                    Thêm vị trí
                  </button>
                  <button type="button" className="danger" onClick={() => update((v) => { v.departments.splice(i, 1); return v; })}>
                    Xoá ban {i + 1}
                  </button>
                </div>
              </fieldset>
            ))}
            <div className="actions">
              <button type="button" onClick={() => update((v) => { v.departments.push(emptyDepartment()); return v; })}>
                Thêm ban
              </button>
            </div>
          </section>

          <div className="actions sticky-actions">
            <button type="button" onClick={() => send('draft')} disabled={busy}>
              Lưu nháp
            </button>
            <button type="button" aria-expanded={preview} onClick={() => setPreview((p) => !p)}>
              {preview ? 'Ẩn xem trước' : 'Xem trước chiến dịch'}
            </button>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Đang gửi…' : 'Công bố chiến dịch'}
            </button>
          </div>
        </fieldset>
      </form>

      {preview ? (
        <section id="campaign-preview" className="preview" aria-labelledby="preview-title">
          <h2 id="preview-title">Xem trước: sinh viên sẽ thấy như sau</h2>
          <CampaignView campaign={{ ...toBody(values), phase: meta.phase }} level={3} />
        </section>
      ) : null}

      <p>
        <Link className="button-link secondary" to="/executive/applications">
          Đến trang duyệt hồ sơ
        </Link>
      </p>
    </>
  );
}
