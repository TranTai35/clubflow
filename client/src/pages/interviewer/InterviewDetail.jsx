import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment } from '../../lib/format.js';
import { focusFirstError, hasErrors } from '../../lib/validate.js';
import { ChoiceGroup, Field, FormMessage } from '../../components/Field.jsx';
import { Empty, Loadable } from '../../components/State.jsx';
import CvViewer from '../../components/CvViewer.jsx';

// C10 — one assigned interview: the application, its CV, and one assessment
// (GET /api/interviews/:applicationId, POST …/assessment).
export default function InterviewDetail() {
  const { applicationId } = useParams();
  useTitle(`Phỏng vấn ${applicationId}`);
  const res = useResource(`/api/interviews/${encodeURIComponent(applicationId)}`);
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <Link to="/interviewer">Buổi phỏng vấn của tôi</Link>
        </p>
        <h1>Phỏng vấn {applicationId}</h1>
      </header>
      {res.status === 'error' && res.error.status === 404 ? (
        <Empty>
          <p>Chưa có buổi phỏng vấn nào cho {applicationId}. Buổi phỏng vấn chỉ có sau khi Ban điều hành chốt lịch.</p>
          <p><Link to="/interviewer">Quay lại danh sách phỏng vấn</Link></p>
        </Empty>
      ) : (
      <Loadable res={res} what={`buổi phỏng vấn ${applicationId}`}>
        {({ interview: i }) => (
          <div className="detail-grid">
            <section className="panel" aria-labelledby="who-title">
              <h2 id="who-title">
                {i.applicant.name} · {i.position.title}
              </h2>
              <dl className="facts compact">
                <div><dt>Thời gian</dt><dd>{formatDate(i.date)}, {i.start}–{i.end}</dd></div>
                <div><dt>Phòng</dt><dd>{i.room.name}</dd></div>
                <div><dt>MSSV</dt><dd>{i.application.studentId}</dd></div>
                <div><dt>Khoa</dt><dd>{i.application.faculty}</dd></div>
                <div><dt>E-mail</dt><dd>{i.application.email}</dd></div>
                <div><dt>Số điện thoại</dt><dd>{i.application.phone}</dd></div>
              </dl>
              <h3>Thư động lực</h3>
              <p className="statement">{i.application.statement}</p>
              <h3>CV</h3>
              <CvViewer applicationId={i.applicationId} fileName={i.application.cv.fileName} />
            </section>
            <section className="panel" aria-labelledby="assess-title">
              <h2 id="assess-title">Đánh giá</h2>
              {i.assessment ? (
                <AssessmentView a={i.assessment} />
              ) : (
                <AssessmentForm
                  applicationId={i.applicationId}
                  onSaved={(assessment) => res.setData((d) => ({ interview: { ...d.interview, assessment } }))}
                />
              )}
            </section>
          </div>
        )}
      </Loadable>
      )}
    </div>
  );
}

function AssessmentView({ a }) {
  return (
    <>
      <p className="notice">Đã nộp lúc {formatMoment(a.submittedAt)}. Mỗi buổi phỏng vấn chỉ có một bản đánh giá và không sửa được.</p>
      <dl className="facts compact">
        <div><dt>Điểm</dt><dd>{a.score} / 5</dd></div>
        <div><dt>Đề xuất</dt><dd>{a.recommendation === 'pass' ? 'Đạt' : 'Không đạt'}</dd></div>
        <div><dt>Nhận xét</dt><dd>{a.comments}</dd></div>
      </dl>
    </>
  );
}

function validate(v) {
  const e = {};
  if (!v.score) e.score = 'Cho điểm từ 1 đến 5.';
  if (!v.recommendation) e.recommendation = 'Chọn Đạt hoặc Không đạt.';
  if (!v.comments.trim() || v.comments.length > 1000) e.comments = 'Viết nhận xét (tối đa 1000 ký tự).';
  return e;
}

function AssessmentForm({ applicationId, onSaved }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [values, setValues] = useState({ score: '', recommendation: '', comments: '' });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');
  const set = (k, v) => {
    const next = { ...values, [k]: v };
    setValues(next);
    if (tried) setErrors(validate(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFormError('');
    const errs = validate(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    await run(async () => {
      try {
        const { assessment } = await request(`/api/interviews/${applicationId}/assessment`, {
          method: 'POST',
          body: { score: Number(values.score), recommendation: values.recommendation, comments: values.comments.trim() },
        });
        onSaved(assessment);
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
    <form className="form" onSubmit={onSubmit} noValidate>
      <FormMessage>{formError}</FormMessage>
      <ChoiceGroup
        id="a-score"
        name="score"
        legend="Điểm"
        type="radio"
        inline
        options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))}
        value={values.score}
        onChange={(v) => set('score', v)}
        error={errors.score}
      />
      <ChoiceGroup
        id="a-recommendation"
        name="recommendation"
        legend="Đề xuất"
        type="radio"
        inline
        options={[{ value: 'pass', label: 'Đạt' }, { value: 'fail', label: 'Không đạt' }]}
        value={values.recommendation}
        onChange={(v) => set('recommendation', v)}
        error={errors.recommendation}
      />
      <Field
        id="a-comments"
        name="comments"
        label="Nhận xét"
        hint={`${values.comments.length} / 1000 ký tự`}
        as="textarea"
        rows={5}
        value={values.comments}
        onChange={(e) => set('comments', e.target.value)}
        error={errors.comments}
      />
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Đang gửi…' : 'Nộp đánh giá'}
        </button>
      </div>
    </form>
  );
}
