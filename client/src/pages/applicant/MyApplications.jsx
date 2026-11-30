import { Link } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, plural, STATUS_LABEL } from '../../lib/format.js';
import { Badge, Empty, Loadable } from '../../components/State.jsx';
import { resultText, screeningText } from './statusText.js';

// C6 — one row per application of the signed-in applicant, from GET /api/applications.
export default function MyApplications() {
  useTitle('Hồ sơ của tôi');
  const res = useResource('/api/applications');

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ứng viên</p>
        <h1>Hồ sơ của tôi</h1>
        <p className="lead">Mỗi hồ sơ dành cho một vị trí và đi qua các bước riêng: duyệt hồ sơ, phỏng vấn, kết quả.</p>
        <p>
          <Link className="button-link secondary" to="/">
            Ứng tuyển vị trí khác
          </Link>
        </p>
      </header>
      <Loadable res={res} what="hồ sơ của bạn">
        {({ items }) =>
          items.length === 0 ? (
            <Empty>
              <p>Bạn chưa ứng tuyển vị trí nào.</p>
              <p>
                <Link to="/">Xem chiến dịch và các vị trí</Link>
              </p>
            </Empty>
          ) : (
            <section aria-labelledby="apps-title">
              <h2 id="apps-title">{plural(items.length, 'hồ sơ')}</h2>
              <ul className="card-list">
                {items.map((a) => (
                  <li key={a.id} className="panel app-card">
                    <h3>
                      {a.position.title} <span className="muted">({a.id})</span>
                    </h3>
                    <dl className="facts compact">
                      <div>
                        <dt>Ban</dt>
                        <dd>{a.position.department}</dd>
                      </div>
                      <div>
                        <dt>Ngày nộp</dt>
                        <dd>{formatMoment(a.submittedAt)}</dd>
                      </div>
                      <div>
                        <dt>Duyệt hồ sơ</dt>
                        <dd>
                          <Badge status={a.status}>{STATUS_LABEL[a.status]}</Badge> {screeningText(a.status, a.interview)}
                        </dd>
                      </div>
                      <div>
                        <dt>Phỏng vấn</dt>
                        <dd>
                          {a.interview
                            ? `${formatDate(a.interview.date)}, ${a.interview.start}–${a.interview.end}, ${a.interview.room}`
                            : a.status === 'shortlisted'
                              ? 'Chưa có lịch.'
                              : 'Không có phỏng vấn.'}
                        </dd>
                      </div>
                      <div>
                        <dt>Kết quả</dt>
                        <dd>{a.result ? <strong>{resultText(a.result)}</strong> : 'Chưa công bố.'}</dd>
                      </div>
                    </dl>
                    <p>
                      <Link className="button-link secondary" to={`/applications/${a.id}`}>
                        Xem hồ sơ {a.id}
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
