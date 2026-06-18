import { createServer, type Server as HttpServer } from 'http';
import { EventEmitter } from 'events';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import type { Server as IoServer } from 'socket.io';

// Fake SSH stream/client returned by openShell / execStream.
class FakeStream extends EventEmitter {
  stderr = new EventEmitter();
  write = jest.fn();
  setWindow = jest.fn();
  end = jest.fn();
}
const fakeShellStream = new FakeStream();
const fakeLogStream = new FakeStream();
const fakeClient = { end: jest.fn() };

jest.mock('../utils/ssh-pool', () => ({
  openShell: jest.fn(() => Promise.resolve({ client: fakeClient, stream: fakeShellStream })),
  execStream: jest.fn(() => Promise.resolve({ client: fakeClient, stream: fakeLogStream })),
}));

// Socket auth verifies the handshake token; accept any non-empty token in tests.
jest.mock('../modules/auth/service', () => ({
  verifyToken: () => ({ sub: 1, email: 'test@pulse.dev', role: 'OWNER' }),
}));

import { attachSockets } from '../sockets';

let httpServer: HttpServer;
let io: IoServer;
let url: string;

beforeAll((done) => {
  httpServer = createServer();
  io = attachSockets(httpServer);
  httpServer.listen(() => {
    const addr = httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    url = `http://localhost:${port}`;
    done();
  });
});

afterAll(() => {
  io.close();
  httpServer.close();
});

function connect(): ClientSocket {
  return ioClient(url, { transports: ['websocket'], forceNew: true, auth: { token: 'test' } });
}

describe('terminal socket', () => {
  it('pipes SSH output to terminal:output', (done) => {
    const client = connect();
    client.on('connect', () => client.emit('terminal:open', { serverId: 1 }));
    client.on('terminal:output', (p: { serverId: number; data: string }) => {
      expect(p.serverId).toBe(1);
      expect(p.data).toBe('hello\n');
      client.close();
      done();
    });
    // emit data shortly after open so the shell handler is wired
    setTimeout(() => fakeShellStream.emit('data', Buffer.from('hello\n')), 100);
  });
});

describe('logs socket', () => {
  it('emits logs:data per line from the tail stream', (done) => {
    const client = connect();
    const received: string[] = [];
    client.on('connect', () =>
      client.emit('logs:subscribe', { serverId: 2, logType: 'pm2' })
    );
    client.on('logs:data', (p: { serverId: number; line: string }) => {
      received.push(p.line);
      if (received.length === 2) {
        expect(received).toEqual(['line one', 'line two']);
        client.close();
        done();
      }
    });
    setTimeout(() => fakeLogStream.emit('data', Buffer.from('line one\nline two\n')), 100);
  });
});
