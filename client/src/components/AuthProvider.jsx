import { useCallback, useMemo, useState } from 'react';
import { AuthContext } from '../auth.jsx';
import { apiFetch } from '../lib/api.js';

// The signed-in user and the token, kept in localStorage so a route opened
// directly, or reloaded, still knows who is signed in. Components read them
// with useAuth() from auth.jsx.

const STORAGE_KEY = 'clubflow.auth';

function readStored() {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (v && typeof v.token === 'string' && v.user && v.user.role) return v;
  } catch {
    /* nothing stored, or storage unavailable */
  }
  return null;
}

export default function AuthProvider({ children }) {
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
