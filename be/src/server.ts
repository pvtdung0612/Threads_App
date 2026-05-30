import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { logCurlApiMiddleware, printLogCurlStartupHints } from './services/logCurl/index.js';
import { createApiRouter } from './routes/api.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: true
    })
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(logCurlApiMiddleware());

  printLogCurlStartupHints();

  app.use('/api', createApiRouter());

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
      const msg = err.issues[0]?.message ?? 'Invalid input';
      res.status(400).json({ ok: false, error: msg });
      return;
    }
    const status = typeof (err as { status?: number }).status === 'number' ? (err as { status: number }).status : 500;
    const message =
      err instanceof Error ? err.message : typeof err === 'string' ? err : 'Server error';
    res.status(status).json({
      ok: false,
      error: message
    });
  };

  app.use(onError);

  return app;
}
