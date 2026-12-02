// The Express application: middleware, the /api routes and the error shape.
// It does not listen; src/index.js does, so tests can use the app directly.

import express from 'express';
import { config } from './config.js';
import { errorHandler, notFound } from './errors.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // One log line per request, as the mock writes: method, path, status.
  app.use((req, res, next) => {
    res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode}`));
    next();
  });

  // CORS only when CORS_ORIGIN is set; through the Vite proxy it is not needed.
  if (config.corsOrigin) {
    app.use((req, res, next) => {
      res.set('Access-Control-Allow-Origin', config.corsOrigin);
      res.set('Vary', 'Origin');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
      next();
    });
  }

  app.use(express.json({ limit: '1mb' }));

  // The endpoints of docs/api/README.md are mounted here under /api.
  const api = express.Router();
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
