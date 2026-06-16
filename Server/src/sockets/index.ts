import type { Server as HttpServer } from 'http';
import { Server as IoServer } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { registerTerminalHandlers } from './terminal';
import { registerLogHandlers } from './logs';
import type { ClientToServerEvents, ServerToClientEvents } from '../types/contract';

/** Attach Socket.IO to the HTTP server and register all event handlers. */
export function attachSockets(httpServer: HttpServer): IoServer {
  const io = new IoServer<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: env.SOCKET_CORS_ORIGIN, methods: ['GET', 'POST'] },
  });

  io.on('connection', (socket) => {
    logger.info(`socket connected: ${socket.id}`);
    registerTerminalHandlers(socket);
    registerLogHandlers(socket);
    socket.on('disconnect', () => logger.info(`socket disconnected: ${socket.id}`));
  });

  return io;
}
