import { createServer } from 'http';
import { env } from './config/env';
import { logger } from './config/logger';
import { disconnectPrisma } from './config/prisma';
import { createApp } from './app';
import { attachSockets } from './sockets';

async function main(): Promise<void> {
  const httpServer = createServer();
  const io = attachSockets(httpServer);
  const app = createApp(io);
  httpServer.on('request', app);

  httpServer.listen(env.PORT, () => {
    logger.info(`🚀 pulse-server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down...`);
    io.close();
    httpServer.close();
    await disconnectPrisma();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Fatal startup error', err);
  process.exit(1);
});
