import type { Socket } from 'socket.io';
import type { Client, ClientChannel } from 'ssh2';
import { openShell } from '../utils/ssh-pool';
import { logger } from '../config/logger';
import type { ClientToServerEvents, ServerToClientEvents } from '../types/contract';

type S = Socket<ClientToServerEvents, ServerToClientEvents>;

interface Session {
  client: Client;
  stream: ClientChannel;
}

/** Wire terminal:* events for one connected socket. */
export function registerTerminalHandlers(socket: S): void {
  // One PTY session per serverId on this socket.
  const sessions = new Map<number, Session>();

  socket.on('terminal:open', async ({ serverId, password }) => {
    if (sessions.has(serverId)) return;
    try {
      const { client, stream } = await openShell(serverId, 80, 24, password);
      sessions.set(serverId, { client, stream });

      stream.on('data', (d: Buffer) => {
        socket.emit('terminal:output', { serverId, data: d.toString('utf8') });
      });
      stream.on('close', () => {
        client.end();
        sessions.delete(serverId);
        socket.emit('terminal:closed', { serverId });
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      socket.emit('terminal:output', { serverId, data: `\r\n[pulse] ${message}\r\n` });
      socket.emit('terminal:closed', { serverId });
    }
  });

  socket.on('terminal:input', ({ serverId, data }) => {
    sessions.get(serverId)?.stream.write(data);
  });

  socket.on('terminal:resize', ({ serverId, cols, rows }) => {
    sessions.get(serverId)?.stream.setWindow(rows, cols, 0, 0);
  });

  socket.on('terminal:close', ({ serverId }) => {
    const s = sessions.get(serverId);
    if (!s) return;
    s.stream.end();
    s.client.end();
    sessions.delete(serverId);
    socket.emit('terminal:closed', { serverId });
  });

  socket.on('disconnect', () => {
    for (const [serverId, s] of sessions) {
      try {
        s.stream.end();
        s.client.end();
      } catch (err) {
        logger.warn(`terminal cleanup failed for server ${serverId}`, err);
      }
    }
    sessions.clear();
  });
}
