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

/** Build the Express app. `io` is injected so deploy can stream over sockets. */
export function createApp(io: IoServer): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.SOCKET_CORS_ORIGIN }));
  app.use(express.json());
  if (env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.get('/ping', (_req, res) => res.json({ status: 'ok', service: 'pulse-server' }));

  const sensitiveLimiter = rateLimit({ windowMs: 60_000, max: 30 });

  app.use('/api/servers', serversRouter);
  app.use('/api/ssh', sensitiveLimiter, sshRouter);
  app.use('/api/commands', commandsRouter);
  app.use('/api/deploy', sensitiveLimiter, createDeployRouter(io));
  app.use('/api/ai', aiRouter);
  app.use('/api/activity', activityRouter);
  app.use('/api/files', sensitiveLimiter, filesRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
