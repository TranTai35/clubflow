import { useCallback, useEffect, useState } from 'react';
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
  const [state, setState] = useState({
    status: path ? 'loading' : 'idle',
    data: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) {
      setState({ status: 'idle', data: null, error: null });
      return undefined;
    }
    const ctl = new AbortController();
    let live = true;
    setState({ status: 'loading', data: null, error: null });
    request(path, { signal: ctl.signal })
      .then((data) => {
        if (live) setState({ status: 'ready', data, error: null });
      })
      .catch((error) => {
        if (!live || error.name === 'AbortError') return;
        setState({ status: 'error', data: null, error });
      });
    return () => {
      live = false;
      ctl.abort();
    };
  }, [path, attempt, request]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback(
    (next) => setState((s) => ({ ...s, data: typeof next === 'function' ? next(s.data) : next })),
    [],
  );
  return { ...state, reload, setData };
}

/** The value, once it has stopped changing for `ms`. */
export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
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
