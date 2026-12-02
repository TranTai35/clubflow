// The one error shape of docs/api/README.md:
//   { "error": { "code", "message", "details" } }   details is always an object.

export class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const errorBody = (code, message, details = {}) => ({ error: { code, message, details } });

/** Unknown paths answer 404 NOT_FOUND in the error shape. */
export function notFound(req, res) {
  res.status(404).json(errorBody('NOT_FOUND', `There is no endpoint ${req.method} ${req.path}.`));
}

/** Last middleware: turns every thrown error into the error shape. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    res.status(err.status).json(errorBody(err.code, err.message, err.details));
    return;
  }
  // express.json() on a body that is not JSON
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json(errorBody('VALIDATION_ERROR', 'The body is not valid JSON.'));
    return;
  }
  console.error(`${req.method} ${req.originalUrl} failed:`, err);
  res.status(500).json(errorBody('SERVER_ERROR', 'The server failed. Try again.'));
}
