import { useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { homeFor, ROLE_LABEL, useAuth } from '../auth.jsx';
import { useResource } from '../lib/hooks.js';

const NAV = {
  visitor: [{ to: '/', label: 'Chiến dịch', end: true }],
  applicant: [
    { to: '/', label: 'Chiến dịch', end: true },
    { to: '/my-applications', label: 'Hồ sơ của tôi' },
    { to: '/notifications', label: 'Thông báo', badge: true },
  ],
  executive: [
    { to: '/executive', label: 'Tổng quan', end: true },
    { to: '/executive/campaign', label: 'Chiến dịch' },
    { to: '/executive/setup', label: 'Thiết lập phỏng vấn' },
    { to: '/executive/applications', label: 'Duyệt hồ sơ' },
    { to: '/executive/schedule', label: 'Lịch phỏng vấn' },
    { to: '/executive/results', label: 'Kết quả' },
  ],
  interviewer: [{ to: '/interviewer', label: 'Buổi phỏng vấn của tôi' }],
};

export const NOTIFICATIONS_CHANGED = 'clubflow:notifications-changed';

/** Unread count next to the applicant's Notifications link. Silent when it cannot load. */
function UnreadBadge() {
  const res = useResource('/api/notifications');
  const { reload } = res;
  useEffect(() => {
    window.addEventListener(NOTIFICATIONS_CHANGED, reload);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, reload);
  }, [reload]);
  if (res.status !== 'ready') return null;
  const n = res.data.items.filter((x) => !x.read).length;
  if (!n) return null;
  return (
    <span className="count">
      {n}
      <span className="visually-hidden"> chưa đọc</span>
    </span>
  );
}

export default function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const links = NAV[user ? user.role : 'visitor'];

  const onSignOut = () => {
    signOut();
    navigate('/signin', { replace: true });
  };

  return (
    <>
      <a className="skip-link" href="#main">
        Bỏ qua, đến nội dung chính
      </a>
      <header className="site-header">
        <div className="container masthead">
          <Link className="wordmark" to={user ? homeFor(user.role) : '/'}>
            <span className="brand-mark" aria-hidden="true">
              C
            </span>
            ClubFlow
          </Link>
          <nav aria-label="Menu chính">
            <ul className="nav-list">
              {links.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} end={l.end}>
                    {l.label}
                    {l.badge ? <UnreadBadge /> : null}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="account">
            {user ? (
              <>
                <p className="who">
                  {user.name}
                  <span className="role"> · {ROLE_LABEL[user.role]}</span>
                </p>
                <button type="button" className="secondary" onClick={onSignOut}>
                  Đăng xuất
                </button>
              </>
            ) : (
              <Link className="button-link secondary" to="/signin">
                Đăng nhập
              </Link>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="container" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  );
}
