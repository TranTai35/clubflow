import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, plural } from '../../lib/format.js';
import { ChoiceGroup, FormMessage } from '../../components/Field.jsx';
import { Badge, Empty, Loadable } from '../../components/State.jsx';

// C11 (Executive) — record Pass or Fail for each interviewed application and
// publish it (docs/api/07-results.md). One form per application.
export default function Results() {
  useTitle('Kết quả phỏng vấn');
  const res = useResource('/api/interviews');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ban điều hành · Bước 5</p>
        <h1>Kết quả phỏng vấn</h1>
        <p className="lead">Mỗi hồ sơ có kết quả riêng. «Ghi nhận» chỉ lưu nội bộ; «Công bố» cho ứng viên thấy và gửi thông báo.</p>
      </header>
      <Loadable res={res} what="danh sách phỏng vấn">
        {({ items }) =>
          items.length === 0 ? (
            <Empty>
              <p>Chưa có buổi phỏng vấn nào. Kết quả được ghi nhận sau khi lịch được chốt.</p>
              <p><Link to="/executive/schedule">Đến trang xếp lịch phỏng vấn</Link></p>
            </Empty>
          ) : (
            <section aria-labelledby="results-title">
              <h2 id="results-title">
                {plural(items.length, 'buổi phỏng vấn')} · {items.filter((i) => i.result?.publishedAt).length} đã công bố ·{' '}
                {items.filter((i) => i.assessment).length} đã đánh giá
              </h2>
              <ul className="card-list">
                {items.map((i) => (
                  <ResultCard
                    key={i.applicationId}
                    interview={i}
                    onChanged={(result) => res.setData((d) => ({ ...d, items: d.items.map((x) => (x.applicationId === i.applicationId ? { ...x, result } : x)) }))}
                  />
                ))}
              </ul>
            </section>
          )
        }
      </Loadable>
    </div>
  );
}

function ResultCard({ interview: i, onChanged }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [decision, setDecision] = useState(i.result?.decision || '');
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null);
  const published = Boolean(i.result?.publishedAt);
  const fieldId = `decision-${i.applicationId}`;

  const record = async (e) => {
    e.preventDefault();
    if (busy) return;
    setMessage(null);
    if (!decision) {
      setError('Chọn Đạt hoặc Không đạt.');
      document.getElementById(`${fieldId}-0`)?.focus();
      return;
    }
    setError('');
    await run(async () => {
      try {
        const { application } = await request(`/api/applications/${i.applicationId}/result`, { method: 'PUT', body: { decision } });
        onChanged(application.result);
        setMessage({ kind: 'success', text: `Đã ghi nhận «${application.result.decision === 'pass' ? 'Đạt' : 'Không đạt'}» cho ${i.applicationId}. Chưa công bố.` });
      } catch (ex) {
        if (ex.status === 400) setError(ex.details.decision || ex.message);
        else setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  const publish = async () => {
    if (busy) return;
    setMessage(null);
    await run(async () => {
      try {
        const { application } = await request(`/api/applications/${i.applicationId}/result/publish`, { method: 'POST' });
        onChanged(application.result);
        setMessage({ kind: 'success', text: `Đã công bố. ${i.applicant.name} sẽ thấy kết quả ở hồ sơ ${i.applicationId} và nhận được thông báo.` });
      } catch (ex) {
        setMessage({ kind: 'error', text: ex.message });
      }
    });
  };

  return (
    <li className="panel result-card">
      <h3>
        {i.applicationId} · {i.applicant.name} · {i.position.title}
      </h3>
      <p className="muted">
        {formatDate(i.date)}, {i.start}–{i.end}, {i.room.name} · người phỏng vấn {i.interviewer.name}
      </p>
      <p>
        <strong>Đánh giá:</strong>{' '}
        {i.assessment
          ? `${i.assessment.score}/5, đề xuất ${i.assessment.recommendation === 'pass' ? 'Đạt' : 'Không đạt'} — ${i.assessment.comments}`
          : 'chưa nộp.'}
      </p>
      <p>
        <strong>Kết quả:</strong>{' '}
        {i.result ? (
          <>
            <Badge status={i.result.decision}>{i.result.decision === 'pass' ? 'Đạt' : 'Không đạt'}</Badge>{' '}
            {published ? `đã công bố lúc ${formatMoment(i.result.publishedAt)}` : 'đã ghi nhận, chưa công bố'}
          </>
        ) : (
          'chưa ghi nhận'
        )}
      </p>
      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>
      {published ? null : (
        <form className="form" onSubmit={record} noValidate>
          <ChoiceGroup
            id={fieldId}
            name={`decision-${i.applicationId}`}
            legend={`Quyết định cho ${i.applicationId}`}
            type="radio"
            inline
            options={[{ value: 'pass', label: 'Đạt' }, { value: 'fail', label: 'Không đạt' }]}
            value={decision}
            onChange={(v) => { setDecision(v); setError(''); }}
            error={error}
          />
          <div className="actions">
            <button type="submit" disabled={busy}>
              Ghi nhận kết quả<span className="visually-hidden"> cho {i.applicationId}</span>
            </button>
            <button type="button" className="primary" onClick={publish} disabled={busy || !i.result}>
              Công bố kết quả<span className="visually-hidden"> cho {i.applicationId}</span>
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
