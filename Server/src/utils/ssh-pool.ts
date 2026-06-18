import { AsyncLocalStorage } from 'async_hooks';
import { Client, type ClientChannel, type ConnectConfig, type SFTPWrapper } from 'ssh2';
import { prisma } from '../config/prisma';
import { decrypt } from './crypto';
import { HttpError } from '../middleware/errorHandler';
import type { ExecResult } from '../types/contract';

const CONNECT_TIMEOUT_MS = 10_000;
const IDLE_CLOSE_MS = 60_000; // close a pooled connection after this much inactivity
const KEEPALIVE_MS = 20_000;

/**
 * Carries the per-session SSH password supplied via the `x-vps-password` header
 * for servers whose password is NOT stored. Set by middleware (see app.ts) so
 * existing service/router code keeps calling exec/withSftp without threading the
 * password through every signature. Socket handlers, which have no request scope,
 * pass the password explicitly instead.
 */
export const sshPasswordStore = new AsyncLocalStorage<{ password?: string }>();

export interface SshTarget {
  host: string;
  port: number;
  username: string;
  password: string;
}

/**
 * Resolve SSH connection details for a server.
 * - If the password is remembered, use the stored (decrypted) one.
 * - Otherwise use the transient password: the explicit arg (sockets) or the
 *   one carried in the request scope (HTTP). Throws 428 when none is available.
 */
export async function getSshTarget(serverId: number, transientPassword?: string): Promise<SshTarget> {
  const server = await prisma.server.findUnique({ where: { id: serverId } });
  if (!server) throw new HttpError(404, `Server ${serverId} not found`);

  let password: string;
  if (server.rememberPassword && server.encryptedPassword) {
    password = decrypt(server.encryptedPassword);
  } else {
    const candidate = transientPassword ?? sshPasswordStore.getStore()?.password;
    if (!candidate) {
      throw new HttpError(428, `Password required for server ${serverId}`);
    }
    password = candidate;
  }

  return {
    host: server.host,
    port: server.port,
    username: server.username,
    password,
  };
}

function baseConfig(target: SshTarget): ConnectConfig {
  return {
    host: target.host,
    port: target.port,
    username: target.username,
    password: target.password,
    readyTimeout: CONNECT_TIMEOUT_MS,
    // Keep idle connections alive and detect dead ones.
    keepaliveInterval: KEEPALIVE_MS,
    keepaliveCountMax: 3,
  };
}

/** Open a raw SSH connection (caller is responsible for client.end()). */
export function connect(target: SshTarget, retries = 1): Promise<Client> {
  return new Promise((resolve, reject) => {
    const client = new Client();
    let settled = false;
    client
      .on('ready', () => {
        settled = true;
        resolve(client);
      })
      .on('error', (err) => {
        if (settled) return; // post-ready errors are handled by the pool's drop handlers
        settled = true;
        client.end();
        if (retries > 0) {
          connect(target, retries - 1).then(resolve, reject);
        } else {
          reject(new HttpError(502, `SSH connection failed: ${err.message}`));
        }
      })
      .connect(baseConfig(target));
  });
}

/* ------------------------------------------------------------------ *
 * Connection pool — one warm, authenticated connection per server,
 * reused by exec()/withSftp() so we don't re-handshake per command.
 * Interactive features (terminal/logs) keep their own dedicated
 * connections (the caller owns client.end()).
 * ------------------------------------------------------------------ */

interface PoolEntry {
  clientPromise: Promise<Client>;
  refs: number; // in-flight operations
  idleTimer: NodeJS.Timeout | null;
}

const pool = new Map<number, PoolEntry>();

function dropEntry(serverId: number, entry: PoolEntry): void {
  if (pool.get(serverId) === entry) pool.delete(serverId);
}

/** Get (or open) the pooled connection for a server and mark it in-use. */
async function acquire(serverId: number, password?: string): Promise<Client> {
  let entry = pool.get(serverId);

  if (!entry) {
    const target = await getSshTarget(serverId, password);
    const clientPromise = connect(target);
    const created: PoolEntry = { clientPromise, refs: 0, idleTimer: null };
    entry = created;
    pool.set(serverId, created);

    // If the connection fails or later dies, remove it so the next call reconnects.
    clientPromise.then(
      (client) => {
        const drop = () => dropEntry(serverId, created);
        client.on('close', drop).on('end', drop).on('error', drop);
      },
      () => dropEntry(serverId, created)
    );
  }

  if (entry.idleTimer) {
    clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
  }
  entry.refs++;

  try {
    return await entry.clientPromise;
  } catch (err) {
    // Connect failed — undo the ref and ensure the entry is gone.
    entry.refs--;
    dropEntry(serverId, entry);
    throw err;
  }
}

/** Release an in-use connection; schedule an idle close when nothing is using it. */
function release(serverId: number): void {
  const entry = pool.get(serverId);
  if (!entry) return;
  entry.refs = Math.max(0, entry.refs - 1);
  if (entry.refs === 0 && !entry.idleTimer) {
    entry.idleTimer = setTimeout(() => {
      dropEntry(serverId, entry);
      entry.clientPromise.then((c) => c.end()).catch(() => undefined);
    }, IDLE_CLOSE_MS);
  }
}

/** Close every pooled connection (graceful shutdown). */
export function closeAllConnections(): void {
  for (const [serverId, entry] of pool) {
    if (entry.idleTimer) clearTimeout(entry.idleTimer);
    entry.clientPromise.then((c) => c.end()).catch(() => undefined);
    pool.delete(serverId);
  }
}

/** Run a single command on the pooled connection and resolve with stdout/stderr/exit code. */
export async function exec(serverId: number, command: string, password?: string): Promise<ExecResult> {
  const client = await acquire(serverId, password);
  try {
    return await new Promise<ExecResult>((resolve, reject) => {
      client.exec(command, (err, stream: ClientChannel) => {
        if (err) return reject(new HttpError(502, err.message));
        let stdout = '';
        let stderr = '';
        stream
          .on('close', (code: number | null) => resolve({ stdout, stderr, code }))
          .on('data', (d: Buffer) => (stdout += d.toString()))
          .stderr.on('data', (d: Buffer) => (stderr += d.toString()));
      });
    });
  } finally {
    release(serverId); // connection stays warm in the pool for reuse
  }
}

/**
 * Open a streaming exec (e.g. `tail -f`). Returns the live client + stream so the
 * caller can wire data handlers and tear it down. Caller MUST call client.end().
 */
export async function execStream(
  serverId: number,
  command: string,
  password?: string
): Promise<{ client: Client; stream: ClientChannel }> {
  const target = await getSshTarget(serverId, password);
  const client = await connect(target);
  return new Promise((resolve, reject) => {
    client.exec(command, { pty: true }, (err, stream) => {
      if (err) {
        client.end();
        return reject(new HttpError(502, err.message));
      }
      resolve({ client, stream });
    });
  });
}

/**
 * Open an SFTP session on the pooled connection, run `fn`, then release it.
 * Credentials stay internal — only the result of `fn` is returned.
 */
export async function withSftp<T>(
  serverId: number,
  fn: (sftp: SFTPWrapper) => Promise<T>,
  password?: string
): Promise<T> {
  const client = await acquire(serverId, password);
  try {
    const sftp = await new Promise<SFTPWrapper>((resolve, reject) => {
      client.sftp((err, s) => (err ? reject(new HttpError(502, err.message)) : resolve(s)));
    });
    return await fn(sftp);
  } finally {
    release(serverId); // connection stays warm in the pool for reuse
  }
}

/** Open an interactive PTY shell for the terminal feature. */
export async function openShell(
  serverId: number,
  cols = 80,
  rows = 24,
  password?: string
): Promise<{ client: Client; stream: ClientChannel }> {
  const target = await getSshTarget(serverId, password);
  const client = await connect(target);
  return new Promise((resolve, reject) => {
    client.shell({ term: 'xterm-256color', cols, rows }, (err, stream) => {
      if (err) {
        client.end();
        return reject(new HttpError(502, err.message));
      }
      resolve({ client, stream });
    });
  });
}
