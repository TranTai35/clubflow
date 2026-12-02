import { useEffect, useState } from 'react';
import { useRequest } from '../auth.jsx';
import { Loading, ErrorBox } from './State.jsx';

/**
 * The CV of one application, fetched with the token (GET /api/applications/:id/cv).
 * embed: show the PDF in the page (review drawer, interview) or only a download link.
 */
export default function CvViewer({ applicationId, fileName, embed = true }) {
  const request = useRequest();
  const [attempt, setAttempt] = useState(0);
  // The answer is stored with the request it answers; a different key means
  // the current request is still out (see useResource in lib/hooks.js).
  const key = `${attempt}:${applicationId}`;
  const [answer, setAnswer] = useState({ key: null, status: 'loading', url: null, error: null });
  const state = answer.key === key ? answer : { status: 'loading', url: null, error: null };

  useEffect(() => {
    const ctl = new AbortController();
    let url = null;
    request(`/api/applications/${encodeURIComponent(applicationId)}/cv`, {
      raw: true,
      signal: ctl.signal,
    })
      .then((blob) => {
        url = URL.createObjectURL(blob);
        setAnswer({ key, status: 'ready', url, error: null });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setAnswer({ key, status: 'error', url: null, error });
      });
    return () => {
      ctl.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, applicationId, request]);

  if (state.status === 'loading') return <Loading what="the CV" />;
  if (state.status === 'error')
    return <ErrorBox what="the CV" error={state.error} onRetry={() => setAttempt((n) => n + 1)} />;
  return (
    <div className="cv">
      {embed ? (
        <iframe className="cv-frame" src={state.url} title={`CV of application ${applicationId}`} />
      ) : null}
      <p>
        <a
          className="button-link secondary"
          href={state.url}
          download={fileName || `${applicationId}-cv.pdf`}
        >
          Download CV ({fileName})
        </a>
      </p>
    </div>
  );
}
