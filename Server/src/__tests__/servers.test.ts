import request from 'supertest';
import type { Express } from 'express';

// --- Mocks (declared before importing the app) ---
jest.mock('../config/prisma', () => ({
  prisma: {
    server: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    serverMetric: { create: jest.fn(), findFirst: jest.fn() },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
    commandHistory: { create: jest.fn().mockResolvedValue({}) },
  },
  disconnectPrisma: jest.fn(),
}));

jest.mock('../utils/ssh-pool', () => ({
  exec: jest.fn(),
  // app.ts middleware runs each request inside this store; a pass-through is enough.
  sshPasswordStore: { run: (_store: unknown, cb: () => unknown) => cb(), getStore: () => undefined },
}));

// Bypass JWT auth in these route tests; inject an OWNER user.
jest.mock('../middleware/auth', () => ({
  requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { sub: 1, email: 'test@pulse.dev', role: 'OWNER' };
    next();
  },
  requireOwner: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

import { createApp } from '../app';
import { prisma } from '../config/prisma';
import { exec } from '../utils/ssh-pool';

const mockPrisma = prisma as unknown as {
  server: Record<string, jest.Mock>;
  serverMetric: Record<string, jest.Mock>;
};
const mockExec = exec as jest.Mock;

const baseRow = {
  id: 1,
  name: 'web-1',
  host: '10.0.0.1',
  port: 22,
  username: 'root',
  encryptedPassword: 'abcd:ef01',
  rememberPassword: true,
  environment: 'PRODUCTION',
  status: 'UNKNOWN',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

let app: Express;

beforeEach(() => {
  jest.clearAllMocks();
  app = createApp({} as never); // io only used by deploy route
});

describe('GET /api/servers', () => {
  it('returns servers without password fields', async () => {
    mockPrisma.server.findMany.mockResolvedValue([baseRow]);
    const res = await request(app).get('/api/servers');
    expect(res.status).toBe(200);
    expect(res.body[0].name).toBe('web-1');
    expect(res.body[0]).not.toHaveProperty('encryptedPassword');
    expect(res.body[0]).not.toHaveProperty('password');
  });
});

describe('POST /api/servers', () => {
  it('encrypts the password and returns 201 without it', async () => {
    mockPrisma.server.create.mockImplementation(({ data }: { data: { encryptedPassword: string } }) =>
      Promise.resolve({ ...baseRow, ...data })
    );

    const res = await request(app).post('/api/servers').send({
      name: 'web-1',
      host: '10.0.0.1',
      username: 'root',
      password: 'secret123',
    });

    expect(res.status).toBe(201);
    const arg = mockPrisma.server.create.mock.calls[0][0].data;
    expect(arg.encryptedPassword).toMatch(/^[0-9a-f]+:[0-9a-f]+$/); // iv:cipher, not plaintext
    expect(arg.encryptedPassword).not.toContain('secret123');
    expect(res.body).not.toHaveProperty('encryptedPassword');
  });

  it('does NOT store a password when rememberPassword is false', async () => {
    mockPrisma.server.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ ...baseRow, ...data })
    );

    const res = await request(app).post('/api/servers').send({
      name: 'web-1',
      host: '10.0.0.1',
      username: 'root',
      password: 'secret123',
      rememberPassword: false,
    });

    expect(res.status).toBe(201);
    const arg = mockPrisma.server.create.mock.calls[0][0].data;
    expect(arg.encryptedPassword).toBeNull();
    expect(arg.rememberPassword).toBe(false);
    expect(res.body.rememberPassword).toBe(false);
  });

  it('rejects invalid body with 400', async () => {
    const res = await request(app).post('/api/servers').send({ name: 'no-host' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/servers/:id/status', () => {
  it('parses SSH metrics and persists a snapshot', async () => {
    mockPrisma.server.findUnique.mockResolvedValue(baseRow);
    mockPrisma.serverMetric.findFirst.mockResolvedValue(null);
    mockPrisma.serverMetric.create.mockResolvedValue({});
    mockPrisma.server.update.mockResolvedValue(baseRow);
    mockExec.mockResolvedValue({
      stdout: [
        '##CPU##',
        '%Cpu(s):  2.0 us,  1.0 sy,  0.0 ni, 95.0 id',
        '##MEM##',
        'Mem:   2000  500  1500',
        '##DISK##',
        'total  40G  10G  30G  25%  -',
        '##UPTIME##',
        'up 3 days',
      ].join('\n'),
      stderr: '',
      code: 0,
    });

    const res = await request(app).get('/api/servers/1/status');
    expect(res.status).toBe(200);
    expect(res.body.cpu).toBeCloseTo(5); // 100 - 95 idle
    expect(res.body.ramTotal).toBe(2000);
    expect(res.body.diskTotal).toBe(40);
    expect(res.body.uptime).toContain('3 days');
    expect(mockPrisma.serverMetric.create).toHaveBeenCalledTimes(1);
  });

  it('returns 404 for unknown server', async () => {
    mockPrisma.server.findUnique.mockResolvedValue(null);
    const res = await request(app).get('/api/servers/999/status');
    expect(res.status).toBe(404);
  });
});
