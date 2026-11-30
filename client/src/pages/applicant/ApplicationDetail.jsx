import { Link, useLocation, useParams } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, STATUS_LABEL } from '../../lib/format.js';
import { Badge, Loadable } from '../../components/State.jsx';
import { FormMessage } from '../../components/Field.jsx';
import CvViewer from '../../components/CvViewer.jsx';
import { resultText, screeningText } from './statusText.js';

// C5 (after submitting, or the existing application), C6, C11 — one application of the applicant.
export default function ApplicationDetail() {
  const { id } = useParams();
  useTitle(`Hồ sơ ${id}`);
  const { state } = useLocation();
  const res = useResource(`/api/applications/${encodeURIComponent(id)}`);

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <Link to="/my-applications">Hồ sơ của tôi</Link>
        </p>
        <h1>Hồ sơ {id}</h1>
      </header>
      {state?.notice === 'submitted' ? (
        <FormMessage kind="success">Đã nộp hồ sơ. Bạn có thể theo dõi ở đây và trong mục Hồ sơ của tôi.</FormMessage>
      ) : null}
      {state?.notice === 'duplicate' ? (
        <FormMessage kind="info">Bạn đã ứng tuyển vị trí này rồi nên không có hồ sơ mới nào được gửi. Đây là hồ sơ hiện có của bạn.</FormMessage>
      ) : null}
      <Loadable res={res} what={`hồ sơ ${id}`}>
        {({ application: a }) => (
          <div className="detail-grid">
            <section className="panel" aria-labelledby="progress-title">
              <h2 id="progress-title">
                {a.position.title} · {a.position.department}
              </h2>
              <ol className="progress">
                <li className="done">
                  <strong>Đã nộp</strong> {formatMoment(a.submittedAt)}
                </li>
                <li className={a.status === 'submitted' ? 'current' : 'done'}>
                  <strong>Duyệt hồ sơ</strong> <Badge status={a.status}>{STATUS_LABEL[a.status]}</Badge>
                  <span className="block">{screeningText(a.status, a.interview)}</span>
                </li>
                {a.status !== 'rejected' ? (
                  <li className={a.interview ? 'done' : 'todo'}>
                    <strong>Phỏng vấn</strong>{' '}
                    {a.interview
                      ? `${formatDate(a.interview.date)}, ${a.interview.start}–${a.interview.end}, ${a.interview.room}`
                      : 'Chưa có lịch.'}
                  </li>
                ) : null}
                {a.status !== 'rejected' ? (
                  <li className={a.result ? 'done' : 'todo'}>
                    <strong>Kết quả</strong> {a.result ? resultText(a.result) : 'Chưa công bố.'}
                  </li>
                ) : null}
              </ol>
            </section>

            <section className="panel" aria-labelledby="details-title">
              <h2 id="details-title">Thông tin bạn đã gửi</h2>
              <dl className="facts compact">
                <div>
                  <dt>Họ và tên</dt>
                  <dd>{a.applicant.name}</dd>
                </div>
                <div>
                  <dt>MSSV</dt>
                  <dd>{a.applicant.studentId}</dd>
                </div>
                <div>
                  <dt>E-mail</dt>
                  <dd>{a.applicant.email}</dd>
                </div>
                <div>
                  <dt>Số điện thoại</dt>
                  <dd>{a.phone}</dd>
                </div>
                <div>
                  <dt>Khoa</dt>
                  <dd>{a.faculty}</dd>
                </div>
                <div>
                  <dt>Có thể phỏng vấn</dt>
                  <dd>{a.availability.length ? a.availability.map((s) => `${s.start}–${s.end}`).join(', ') : 'Chưa chọn khung giờ.'}</dd>
                </div>
              </dl>
              <h3>Thư động lực</h3>
              <p className="statement">{a.statement}</p>
              <h3>CV</h3>
              <CvViewer applicationId={a.id} fileName={a.cv.fileName} embed={false} />
            </section>
          </div>
        )}
      </Loadable>
    </div>
  );
}
