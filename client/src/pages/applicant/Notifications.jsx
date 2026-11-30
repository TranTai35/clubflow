import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatMoment, plural } from '../../lib/format.js';
import { Empty, Loadable } from '../../components/State.jsx';
import { FormMessage } from '../../components/Field.jsx';
import { NOTIFICATIONS_CHANGED } from '../../components/Layout.jsx';

// C11 — in-app notifications (GET /api/notifications, POST /api/notifications/:id/read).
export default function Notifications() {
  useTitle('Thông báo');
  const res = useResource('/api/notifications');
  const request = useRequest();
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');

  const markRead = async (id) => {
    if (pending) return;
    setPending(id);
    setError('');
    try {
      const { notification } = await request(`/api/notifications/${id}/read`, { method: 'POST' });
      res.setData((d) => ({ ...d, items: d.items.map((n) => (n.id === id ? notification : n)) }));
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ứng viên</p>
        <h1>Thông báo</h1>
        <p className="lead">ClubFlow báo cho bạn ở đây khi lịch phỏng vấn được chốt và khi có kết quả.</p>
      </header>
      <FormMessage>{error}</FormMessage>
      <Loadable res={res} what="thông báo">
        {({ items }) =>
          items.length === 0 ? (
            <Empty>
              <p>Chưa có thông báo nào.</p>
            </Empty>
          ) : (
            <section aria-labelledby="notes-title">
              <h2 id="notes-title">
                {plural(items.length, 'thông báo')}, {items.filter((n) => !n.read).length} chưa đọc
              </h2>
              <ul className="card-list">
                {items.map((n) => (
                  <li key={n.id} className={`panel notification ${n.read ? 'read' : 'unread'}`}>
                    <p className="muted">
                      {n.kind === 'result' ? 'Kết quả' : 'Phỏng vấn'} · {formatMoment(n.createdAt)} · {n.read ? 'Đã đọc' : 'Chưa đọc'}
                    </p>
                    <p>{n.message}</p>
                    <div className="actions">
                      <Link className="button-link secondary" to={`/applications/${n.applicationId}`}>
                        Xem hồ sơ {n.applicationId}
                      </Link>
                      {!n.read ? (
                        <button type="button" onClick={() => markRead(n.id)} disabled={pending === n.id}>
                          {pending === n.id ? 'Đang lưu…' : 'Đánh dấu đã đọc'}
                        </button>
                      ) : null}
                    </div>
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
