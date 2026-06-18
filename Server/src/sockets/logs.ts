import type { Socket } from 'socket.io';
import type { Client, ClientChannel } from 'ssh2';
import { execStream } from '../utils/ssh-pool';
import { shellQuote } from '../utils/sanitize';
import { logger } from '../config/logger';
import type { ClientToServerEvents, LogType, ServerToClientEvents } from '../types/contract';

type S = Socket<ClientToServerEvents, ServerToClientEvents>;

interface Stream {
  client: Client;
  stream: ClientChannel;
}

function tailCommand(logType: LogType, path?: string): string {
  switch (logType) {
    case 'pm2':
      return 'pm2 logs --raw --lines 50';
    case 'nginx':
      return 'tail -n 50 -f /var/log/nginx/access.log /var/log/nginx/error.log';
    case 'system':
      return 'tail -n 50 -f /var/log/syslog';
    case 'custom':
      if (!path) throw new Error('custom logType requires a path');
      return `tail -n 50 -f ${shellQuote(path)}`;
    default:
      throw new Error(`Unknown logType: ${logType}`);
  }
}

/** Wire logs:* events for one connected socket (multiple concurrent subscriptions). */
export function registerLogHandlers(socket: S): void {
  const subs = new Map<number, Stream>();

  socket.on('logs:subscribe', async ({ serverId, logType, path, password }) => {
    if (subs.has(serverId)) return; // already subscribed
    try {
      const { client, stream } = await execStream(serverId, tailCommand(logType, path), password);
      subs.set(serverId, { client, stream });

      let buffer = '';
      const emitLines = (chunk: string) => {
        buffer += chunk;
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (line.trim()) socket.emit('logs:data', { serverId, logType, line });
        }
      };
      stream.on('data', (d: Buffer) => emitLines(d.toString('utf8')));
      stream.stderr.on('data', (d: Buffer) => emitLines(d.toString('utf8')));
      stream.on('close', () => {
        client.end();
        subs.delete(serverId);
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      socket.emit('logs:data', { serverId, logType, line: `[pulse] ${message}` });
    }
  });

  socket.on('logs:unsubscribe', ({ serverId }) => {
    const s = subs.get(serverId);
    if (!s) return;
    s.stream.end();
    s.client.end();
    subs.delete(serverId);
  });

  socket.on('disconnect', () => {
    for (const [serverId, s] of subs) {
      try {
        s.stream.end();
        s.client.end();
      } catch (err) {
        logger.warn(`logs cleanup failed for server ${serverId}`, err);
      }
    }
    subs.clear();
  });
}
