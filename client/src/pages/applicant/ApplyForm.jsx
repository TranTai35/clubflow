import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth, useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { countWords, formatDate, PHASE_LABEL } from '../../lib/format.js';
import { focusFirstError, hasErrors, validateApplication } from '../../lib/validate.js';
import { ChoiceGroup, Field, FormMessage } from '../../components/Field.jsx';
import { Empty, Loadable } from '../../components/State.jsx';

// C5 — the fixed application form (docs/api/03-applications.md, POST /api/applications).
export default function ApplyForm() {
  useTitle('Ứng tuyển vị trí');
  const { positionId } = useParams();
  const campaign = useResource('/api/campaign');
  const slots = useResource('/api/campaign/slots');

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ứng viên</p>
        <h1>Ứng tuyển vị trí</h1>
        <p className="lead">Mỗi hồ sơ dành cho một vị trí. Muốn ứng tuyển vị trí khác, hãy nộp thêm một hồ sơ.</p>
      </header>
      <Loadable res={[campaign, slots]} what="đơn ứng tuyển">
        {(c, s) => <ApplicationForm campaign={c.campaign} slots={s.items} initialPosition={positionId} />}
      </Loadable>
    </div>
  );
}

function ApplicationForm({ campaign, slots, initialPosition }) {
  const { user } = useAuth();
  const request = useRequest();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const positions = campaign.departments.flatMap((d) => d.positions.map((p) => ({ ...p, department: d.name })));
  const [values, setValues] = useState({
    positionId: positions.some((p) => p.id === initialPosition) ? initialPosition : '',
    fullName: user?.name ?? '',
    studentId: '',
    email: '',
    phone: '',
    faculty: '',
    statement: '',
    availability: [],
    cv: null,
  });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');

  if (positions.length === 0) {
    return (
      <Empty>
        <p>Chiến dịch chưa có vị trí nào để ứng tuyển.</p>
        <p>
          <Link to="/">Quay lại chiến dịch</Link>
        </p>
      </Empty>
    );
  }

  const set = (k, v) => {
    const next = { ...values, [k]: v };
    setValues(next);
    if (tried) setErrors(validateApplication(next));
  };
  const text = (k) => (e) => set(k, e.target.value);
  const words = countWords(values.statement);
  const err = (k) => (tried ? errors[k] : undefined);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFormError('');
    const errs = validateApplication(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    const fd = new FormData();
    for (const k of ['positionId', 'fullName', 'studentId', 'email', 'phone', 'faculty']) fd.append(k, values[k].trim());
    fd.append('statement', values.statement.trim());
    for (const id of values.availability) fd.append('availability', id);
    fd.append('cv', values.cv, values.cv.name);
    await run(async () => {
      try {
        const data = await request('/api/applications', { method: 'POST', body: fd });
        navigate(`/applications/${data.application.id}`, { state: { notice: 'submitted' } });
      } catch (ex) {
        if (ex.code === 'DUPLICATE_APPLICATION' && ex.details.applicationId) {
          navigate(`/applications/${ex.details.applicationId}`, { state: { notice: 'duplicate' } });
        } else if (ex.status === 400) {
          setErrors(ex.details);
          setFormError('Một số trường cần sửa. Chưa có gì được gửi.');
          focusFirstError(ex.details);
        } else {
          // CAMPAIGN_CLOSED and anything else: say so and keep what was entered
          setFormError(ex.message);
        }
      }
    });
  };

  return (
    <form className="panel form" onSubmit={onSubmit} noValidate aria-describedby="apply-campaign">
      <p id="apply-campaign" className="note">
        {campaign.name} · hạn nộp {formatDate(campaign.closesOn)} · phỏng vấn ngày{' '}
        {formatDate(campaign.interviewDate)} · {PHASE_LABEL[campaign.phase]}
      </p>
      <FormMessage>{formError}</FormMessage>

      <h2>Vị trí</h2>
      <Field id="apply-position" name="positionId" label="Vị trí" as="select" value={values.positionId} onChange={text('positionId')} error={err('positionId')}>
        <option value="">Chọn vị trí</option>
        {campaign.departments.map((d) => (
          <optgroup key={d.id} label={d.name}>
            {d.positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </optgroup>
        ))}
      </Field>

      <h2>Thông tin sinh viên</h2>
      <div className="fields">
        <Field id="apply-name" name="fullName" label="Họ và tên" autoComplete="name" value={values.fullName} onChange={text('fullName')} error={err('fullName')} />
        <Field id="apply-student-id" name="studentId" label="MSSV" hint="8 chữ số" inputMode="numeric" value={values.studentId} onChange={text('studentId')} error={err('studentId')} />
        <Field id="apply-email" name="email" label="E-mail" type="email" autoComplete="email" value={values.email} onChange={text('email')} error={err('email')} />
        <Field id="apply-phone" name="phone" label="Số điện thoại" hint="10 chữ số, bắt đầu bằng 0" type="tel" autoComplete="tel" value={values.phone} onChange={text('phone')} error={err('phone')} />
        <Field id="apply-faculty" name="faculty" label="Khoa hoặc ngành học" className="wide" value={values.faculty} onChange={text('faculty')} error={err('faculty')} />
      </div>

      <h2>Hồ sơ của bạn</h2>
      <Field
        id="apply-cv"
        name="cv"
        label="CV (PDF, tối đa 5 MB)"
        hint={values.cv ? `Đã chọn: ${values.cv.name} (${(values.cv.size / 1024 / 1024).toFixed(2)} MB)` : 'Chọn một tệp PDF.'}
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => set('cv', e.target.files?.[0] ?? null)}
        error={err('cv')}
      />
      <Field
        id="apply-statement"
        name="statement"
        label="Thư động lực (tối đa 300 từ)"
        hint={`${words} / 300 từ`}
        as="textarea"
        rows={8}
        value={values.statement}
        onChange={text('statement')}
        error={err('statement')}
      />
      {slots.length === 0 ? (
        <Empty>
          <p>Câu lạc bộ chưa công bố khung giờ phỏng vấn nên chưa thể chọn thời gian.</p>
        </Empty>
      ) : (
        <ChoiceGroup
          id="apply-availability"
          name="availability"
          legend={`Bạn có thể phỏng vấn vào lúc nào trong ngày ${formatDate(campaign.interviewDate)}?`}
          hint="Chọn tất cả khung giờ bạn có thể tham gia."
          options={slots.map((s) => ({ value: s.id, label: `${s.start}–${s.end}` }))}
          value={values.availability}
          onChange={(v) => set('availability', v)}
          error={err('availability')}
        />
      )}

      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Đang gửi…' : 'Nộp hồ sơ'}
        </button>
        <Link className="button-link secondary" to="/">
          Quay lại chiến dịch
        </Link>
      </div>
    </form>
  );
}
