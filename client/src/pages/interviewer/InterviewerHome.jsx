import { Link } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, plural } from '../../lib/format.js';
import { Badge, Empty, Loadable } from '../../components/State.jsx';

// C10 — the interviews assigned to the signed-in interviewer (GET /api/interviews).
export default function InterviewerHome() {
  useTitle('Buổi phỏng vấn của tôi');
  const res = useResource('/api/interviews');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Người phỏng vấn</p>
        <h1>Buổi phỏng vấn của tôi</h1>
        <p className="lead">Các buổi phỏng vấn được giao cho bạn trong lịch đã chốt. Nộp một bản đánh giá sau mỗi buổi.</p>
      </header>
      <Loadable res={res} what="lịch phỏng vấn của bạn">
        {({ items }) =>
          items.length === 0 ? (
            <Empty>
              <p>Bạn chưa được giao buổi phỏng vấn nào. Lịch sẽ hiện ở đây khi Ban điều hành chốt lịch.</p>
            </Empty>
          ) : (
            <section aria-labelledby="int-title">
              <h2 id="int-title">
                {plural(items.length, 'buổi phỏng vấn')} · {items.filter((i) => !i.assessment).length} chưa đánh giá
              </h2>
              <ul className="card-list">
                {items.map((i) => (
                  <li key={i.applicationId} className="panel app-card">
                    <h3>
                      {i.start}–{i.end} · {i.applicant.name}
                    </h3>
                    <p>
                      {formatDate(i.date)} · {i.room.name} · {i.position.title} ({i.applicationId})
                    </p>
                    <p>
                      {i.assessment ? <Badge status="done">Đã đánh giá</Badge> : <Badge status="submitted">Chưa đánh giá</Badge>}
                    </p>
                    <p>
                      <Link className="button-link secondary" to={`/interviewer/interviews/${i.applicationId}`}>
                        Mở buổi phỏng vấn {i.applicationId}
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
