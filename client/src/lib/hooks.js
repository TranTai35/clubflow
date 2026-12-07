import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRequest } from '../auth.jsx';

export function useTitle(title) {
  useEffect(() => {
    document.title = `${title} · ClubFlow`;
  }, [title]);
}

/**
 * Loads one thing from the API: { status: 'loading' | 'ready' | 'error', data, error, reload, setData }.
 * One request per path; reload() asks again without reloading the page (the Retry button);
 * setData() puts the API's answer to an action on the screen.
 */
export function useResource(path) {
  const request = useRequest();
  const [attempt, setAttempt] = useState(0);
  // The answer is stored with the request it answers. While the stored key is
  // not the current one, the current request is still out: that is "loading",
  // so the effect never has to set state before it starts a request.
  const key = path ? `${attempt}:${path}` : null;
  const [answer, setAnswer] = useState({ key: null, status: 'loading', data: null, error: null });

  useEffect(() => {
    if (!path) return undefined;
    const ctl = new AbortController();
    let live = true;
    request(path, { signal: ctl.signal })
      .then((data) => {
        if (live) setAnswer({ key, status: 'ready', data, error: null });
      })
      .catch((error) => {
        if (!live || error.name === 'AbortError') return;
        setAnswer({ key, status: 'error', data: null, error });
      });
    return () => {
      live = false;
      ctl.abort();
    };
  }, [key, path, request]);

  let state;
  if (!path) state = { status: 'idle', data: null, error: null };
  else if (answer.key !== key) state = { status: 'loading', data: null, error: null };
  else state = { status: answer.status, data: answer.data, error: answer.error };

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback(
    (next) => setAnswer((s) => ({ ...s, data: typeof next === 'function' ? next(s.data) : next })),
    [],
  );
  return { ...state, reload, setData };
}

/**
 * Calls `fn` once `ms` after the last call, always with the newest `fn`. A call still waiting
 * when the screen goes away is dropped.
 */
export function useDebouncedCallback(fn, ms = 250) {
  const latest = useRef(fn);
  const timer = useRef(null);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback(
    (...args) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => latest.current(...args), ms);
    },
    [ms],
  );
}

/** Runs one action at a time: { busy, run } — the submit button is disabled while busy. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn) => {
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, run };
}
