import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import type { Server as IoServer } from 'socket.io';
import { env } from './config/env';
import { errorHandler, notFound } from './middleware/errorHandler';
import { serversRouter } from './modules/servers/router';
import { sshRouter } from './modules/ssh/router';
import { commandsRouter } from './modules/commands/router';
import { aiRouter } from './modules/ai/router';
import { createDeployRouter } from './modules/deploy/router';
import { activityRouter } from './modules/activity/router';
import { filesRouter } from './modules/files/router';
import { inventoryRouter } from './modules/inventory/router';
import { knowledgeRouter } from './modules/knowledge/router';
import { authRouter } from './modules/auth/router';
import { notificationsRouter } from './modules/notifications/router';
import { requireAuth } from './middleware/auth';
import { sshPasswordStore } from './utils/ssh-pool';
import { asyncHandler, HttpError } from './middleware/errorHandler';
import { collectRememberedServers } from './jobs/metrics';
import { collectInventoryForRemembered } from './jobs/inventory';

/** Build the Express app. `io` is injected so deploy can stream over sockets. */
export function createApp(io: IoServer): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.SOCKET_CORS_ORIGIN }));
  app.use(express.json());
  if (env.NODE_ENV !== 'test') app.use(morgan('dev'));

  // Carry the per-session SSH password (for servers whose password isn't stored)
  // through the request's async scope so SSH helpers can pick it up.
  app.use((req, _res, next) => {
    const header = req.header('x-vps-password');
    sshPasswordStore.run({ password: header || undefined }, () => next());
  });

  app.get('/ping', (_req, res) => res.json({ status: 'ok', service: 'pulse-server' }));

  const sensitiveLimiter = rateLimit({ windowMs: 60_000, max: 30 });
  const authLimiter = rateLimit({ windowMs: 60_000, max: 10 });

  // Public auth routes.
  app.use('/api/auth', authLimiter, authRouter);

  // Everything below requires a valid token.
  app.use('/api/servers', requireAuth, serversRouter);
  app.use('/api/ssh', requireAuth, sensitiveLimiter, sshRouter);
  app.use('/api/commands', requireAuth, commandsRouter);
  app.use('/api/deploy', requireAuth, sensitiveLimiter, createDeployRouter(io));
  app.use('/api/ai', requireAuth, aiRouter);
  app.use('/api/activity', requireAuth, activityRouter);
  app.use('/api/files', requireAuth, sensitiveLimiter, filesRouter);
  app.use('/api/inventory', requireAuth, sensitiveLimiter, inventoryRouter);
  app.use('/api/knowledge', requireAuth, sensitiveLimiter, knowledgeRouter);
  app.use('/api/notifications', requireAuth, notificationsRouter);

  // Internal: lets an external scheduler (e.g. Render Cron Job) drive metrics
  // collection when the in-process scheduler is disabled or the host sleeps.
  app.post(
    '/api/internal/collect-metrics',
    asyncHandler(async (req, res) => {
      if (env.CRON_SECRET && req.header('x-cron-secret') !== env.CRON_SECRET) {
        throw new HttpError(401, 'Invalid cron secret');
      }
      res.json(await collectRememberedServers());
    })
  );

  app.post(
    '/api/internal/collect-inventory',
    asyncHandler(async (req, res) => {
      if (env.CRON_SECRET && req.header('x-cron-secret') !== env.CRON_SECRET) {
        throw new HttpError(401, 'Invalid cron secret');
      }
      res.json(await collectInventoryForRemembered());
    })
  );

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
