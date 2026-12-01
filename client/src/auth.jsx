import { createContext, useCallback, useContext, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiFetch, ApiError } from './lib/api.js';

// The signed-in user and the token live in this one context, filled by
// <AuthProvider> (components/AuthProvider.jsx). Components read them with
// useAuth(). This file exports no component, so Vite fast refresh keeps working
// for the files that do.

export const AuthContext = createContext(null);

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
  // Kept up to date after each render, so the request function itself does not
  // change on every navigation (that would refetch every screen).
  useLayoutEffect(() => {
    navRef.current = navigate;
    locRef.current = location;
  });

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
