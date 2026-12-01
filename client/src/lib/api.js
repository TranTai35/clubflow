// The one place that talks to the API. Paths are relative (/api/...): Vite
// forwards them to the mock in PA#3 and to the Express server in PA#4.

export class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details || {};
  }
}

/**
 * apiFetch('/api/applications', { method, body, token, signal, raw })
 * - body: a plain object (sent as JSON) or a FormData (sent as multipart)
 * - raw: answer a Blob (for the CV) instead of parsed JSON
 * Throws ApiError with the contract's error shape: { code, message, details }.
 */
export async function apiFetch(path, { method = 'GET', body, token, signal, raw = false } = {}) {
  const headers = { Accept: raw ? 'application/pdf' : 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, { method, headers, body: payload, signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(
      0,
      'NETWORK',
      'The server cannot be reached. Check that the API is running.',
    );
  }

  if (raw && res.ok) return res.blob();

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = data && data.error;
    throw new ApiError(
      res.status,
      err?.code || `HTTP_${res.status}`,
      err?.message || `The server answered ${res.status}.`,
      err?.details || {},
    );
  }
  return data;
}
