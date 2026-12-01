import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { apiFetch, ApiError } from './lib/api.js';
import { useTitle } from './lib/hooks.js';

// The signed-in user and the token live here, and only here. Components read
// them with useAuth(). They are kept in localStorage so a route opened
// directly, or reloaded, still knows who is signed in.

const STORAGE_KEY = 'clubflow.auth';
const AuthContext = createContext(null);

function readStored() {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (v && typeof v.token === 'string' && v.user && v.user.role) return v;
  } catch {
    /* nothing stored, or storage unavailable */
  }
  return null;
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStored);

  const signIn = useCallback(async (email, password) => {
    const data = await apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
    const next = { token: data.token, user: data.user };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* the session still works until the tab closes */
    }
    setAuth(next);
    return data.user;
  }, []);

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setAuth(null);
  }, []);

  const value = useMemo(
    () => ({ user: auth?.user ?? null, token: auth?.token ?? null, signIn, signOut }),
    [auth, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export const ROLE_LABEL = {
  executive: 'Executive',
  applicant: 'Applicant',
  interviewer: 'Interviewer',
};

export function homeFor(role) {
  if (role === 'executive') return '/executive';
  if (role === 'applicant') return '/my-applications';
  if (role === 'interviewer') return '/interviewer';
  return '/';
}

/** The role a path belongs to, or null for public paths. */
export function roleOfPath(pathname) {
  if (pathname === '/executive' || pathname.startsWith('/executive/')) return 'executive';
  if (pathname === '/interviewer' || pathname.startsWith('/interviewer/')) return 'interviewer';
  if (/^\/(apply|applications|my-applications|notifications)(\/|$)/.test(pathname))
    return 'applicant';
  return null;
}

/**
 * A request function that sends the token. A 401 from the API means the token
 * is no longer accepted: sign out and go to sign-in, coming back afterwards.
 */
export function useRequest() {
  const { token, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef(navigate);
  const locRef = useRef(location);
  navRef.current = navigate;
  locRef.current = location;

  return useCallback(
    async (path, opts = {}) => {
      try {
        return await apiFetch(path, { ...opts, token });
      } catch (e) {
        if (e instanceof ApiError && e.status === 401 && token) {
          signOut();
          navRef.current('/signin', {
            replace: true,
            state: { from: locRef.current, expired: true },
          });
        }
        throw e;
      }
    },
    [token, signOut],
  );
}

/** Layout route: signed out → sign-in (and back); another role → turned away. */
export function RequireRole({ role }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/signin" replace state={{ from: location }} />;
  if (user.role !== role) return <WrongRole needed={role} user={user} />;
  return <Outlet />;
}

function WrongRole({ needed, user }) {
  useTitle('Not available for your role');
  return (
    <section className="page narrow">
      <h1>Not available for your role</h1>
      <p className="lead">
        This page is for the {ROLE_LABEL[needed]}. You are signed in as {user.name} (
        {ROLE_LABEL[user.role]}).
      </p>
      <p>
        <Link className="button-link" to={homeFor(user.role)}>
          Go to your home page
        </Link>
      </p>
    </section>
  );
}
