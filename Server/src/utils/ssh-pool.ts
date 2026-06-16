import { Client, type ClientChannel, type ConnectConfig, type SFTPWrapper } from 'ssh2';
import { prisma } from '../config/prisma';
import { decrypt } from './crypto';
import { HttpError } from '../middleware/errorHandler';
import type { ExecResult } from '../types/contract';

const CONNECT_TIMEOUT_MS = 10_000;

export interface SshTarget {
  host: string;
  port: number;
  username: string;
  password: string;
}

/** Load a server row and return decrypted SSH connection details. */
export async function getSshTarget(serverId: number): Promise<SshTarget> {
  const server = await prisma.server.findUnique({ where: { id: serverId } });
  if (!server) throw new HttpError(404, `Server ${serverId} not found`);
  return {
    host: server.host,
    port: server.port,
    username: server.username,
    password: decrypt(server.encryptedPassword),
  };
}

function baseConfig(target: SshTarget): ConnectConfig {
  return {
    host: target.host,
    port: target.port,
    username: target.username,
    password: target.password,
    readyTimeout: CONNECT_TIMEOUT_MS,
  };
}

/** Open a raw SSH connection (caller is responsible for client.end()). */
export function connect(target: SshTarget, retries = 1): Promise<Client> {
  return new Promise((resolve, reject) => {
    const client = new Client();
    client
      .on('ready', () => resolve(client))
      .on('error', (err) => {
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

/** Run a single command and resolve with stdout/stderr/exit code. */
export async function exec(serverId: number, command: string): Promise<ExecResult> {
  const target = await getSshTarget(serverId);
  const client = await connect(target);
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
    client.end();
  }
}

/**
 * Open a streaming exec (e.g. `tail -f`). Returns the live client + stream so the
 * caller can wire data handlers and tear it down. Caller MUST call client.end().
 */
export async function execStream(
  serverId: number,
  command: string
): Promise<{ client: Client; stream: ClientChannel }> {
  const target = await getSshTarget(serverId);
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
 * Open an SFTP session, run `fn`, then always close the connection.
 * Credentials stay internal — only the result of `fn` is returned.
 */
export async function withSftp<T>(
  serverId: number,
  fn: (sftp: SFTPWrapper) => Promise<T>
): Promise<T> {
  const target = await getSshTarget(serverId);
  const client = await connect(target);
  try {
    const sftp = await new Promise<SFTPWrapper>((resolve, reject) => {
      client.sftp((err, s) => (err ? reject(new HttpError(502, err.message)) : resolve(s)));
    });
    return await fn(sftp);
  } finally {
    client.end();
  }
}

/** Open an interactive PTY shell for the terminal feature. */
export async function openShell(
  serverId: number,
  cols = 80,
  rows = 24
): Promise<{ client: Client; stream: ClientChannel }> {
  const target = await getSshTarget(serverId);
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
