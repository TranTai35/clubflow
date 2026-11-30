// The three states of every data screen: loading, error with Retry, empty.

export function Loading({ what }) {
  return (
    <p className="state state-loading" role="status">
      <span className="spinner" aria-hidden="true" />
      Đang tải {what}…
    </p>
  );
}

export function ErrorBox({ what, error, onRetry }) {
  return (
    <div className="state state-error" role="alert">
      <p>
        <strong>Không tải được {what}.</strong> {error?.message}
      </p>
      <button type="button" onClick={onRetry}>
        Thử lại
      </button>
    </div>
  );
}

export function Empty({ children }) {
  return <div className="state state-empty">{children}</div>;
}

/**
 * <Loadable res={useResource(...)} what="the campaign">{(data) => …}</Loadable>
 * `res` may also be a list of resources: children then get every answer, in order.
 */
export function Loadable({ res, what, children }) {
  const list = Array.isArray(res) ? res : [res];
  const failed = list.find((r) => r.status === 'error');
  if (failed) {
    const retry = () => list.filter((r) => r.status === 'error').forEach((r) => r.reload());
    return <ErrorBox what={what} error={failed.error} onRetry={retry} />;
  }
  if (list.some((r) => r.status !== 'ready')) return <Loading what={what} />;
  return Array.isArray(res) ? children(...list.map((r) => r.data)) : children(res.data);
}

export function Badge({ status, children }) {
  return <span className={`badge badge-${status}`}>{children}</span>;
}
