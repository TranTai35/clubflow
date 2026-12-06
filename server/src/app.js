// The Express application: middleware, the /api routes and the error shape.
// It does not listen; src/index.js does, so tests can use the app directly.

import express from 'express';
import { config } from './config.js';
import { errorHandler, forbidden, notFound } from './errors.js';
import { applicationsRouter } from './routes/applications.js';
import { authRouter } from './routes/auth.js';
import { campaignRouter } from './routes/campaign.js';
import { interviewsRouter } from './routes/interviews.js';
import { notificationsRouter } from './routes/notifications.js';
import { scheduleRouter } from './routes/schedule.js';
import { roomsRouter, setupRouter } from './routes/setup.js';

/**
 * S3: CORS for one origin only, CORS_ORIGIN. No cors() package with its open
 * default, never `*`: a request from any other origin gets no CORS headers, so
 * the browser refuses to hand the answer to that page. Without CORS_ORIGIN no
 * header is sent at all (the front end goes through the Vite proxy, same origin).
 */
function corsForOneOrigin(allowed) {
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('origin');
    const isPreflight = req.method === 'OPTIONS' && origin && req.get('access-control-request-method');
    if (!allowed || origin !== allowed) {
      // A cross-origin preflight from an origin that is not allowed is refused outright.
      if (isPreflight) throw forbidden();
      next();
      return;
    }
    res.set('Access-Control-Allow-Origin', allowed);
    if (isPreflight) {
      res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Max-Age', '600');
      res.sendStatus(204);
      return;
    }
    next();
  };
}

/** `corsOrigin` defaults to CORS_ORIGIN; tests pass their own to check S3. */
export function createApp({ corsOrigin = config.corsOrigin } = {}) {
  const app = express();
  app.disable('x-powered-by');

  // One log line per request, as the mock writes: method, path, status (never a header or a body).
  app.use((req, res, next) => {
    res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode}`));
    next();
  });

  app.use(corsForOneOrigin(corsOrigin));
  app.use(express.json({ limit: '1mb' }));

  // The endpoints of docs/api/README.md, under /api. Each router puts
  // authenticate + requireRole(...) on its routes (src/auth.js).
  const api = express.Router();
  api.use('/auth', authRouter);
  api.use('/applications', applicationsRouter);
  api.use('/campaign', campaignRouter);
  api.use('/rooms', roomsRouter);
  api.use('/interview-setup', setupRouter);
  api.use('/schedule', scheduleRouter);
  api.use('/interviews', interviewsRouter);
  api.use('/notifications', notificationsRouter);
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
