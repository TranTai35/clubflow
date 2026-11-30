import { useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { homeFor, ROLE_LABEL, useAuth } from '../auth.jsx';
import { useResource } from '../lib/hooks.js';

const NAV = {
  visitor: [{ to: '/', label: 'Campaign', end: true }],
  applicant: [
    { to: '/', label: 'Campaign', end: true },
    { to: '/my-applications', label: 'My applications' },
    { to: '/notifications', label: 'Notifications', badge: true },
  ],
  executive: [
    { to: '/executive', label: 'Overview', end: true },
    { to: '/executive/campaign', label: 'Campaign' },
    { to: '/executive/setup', label: 'Interview setup' },
    { to: '/executive/applications', label: 'Applications' },
    { to: '/executive/schedule', label: 'Schedule' },
    { to: '/executive/results', label: 'Results' },
  ],
  interviewer: [{ to: '/interviewer', label: 'My interviews' }],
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
      <span className="visually-hidden"> unread</span>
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
        Skip to main content
      </a>
      <header className="site-header">
        <div className="container masthead">
          <Link className="wordmark" to={user ? homeFor(user.role) : '/'}>
            <span className="brand-mark" aria-hidden="true">
              C
            </span>
            ClubFlow
          </Link>
          <nav aria-label="Main">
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
                  Sign out
                </button>
              </>
            ) : (
              <Link className="button-link secondary" to="/signin">
                Sign in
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
