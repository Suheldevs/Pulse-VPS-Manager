/**
 * Shared API/socket contract types.
 *
 * SOURCE OF TRUTH. Copy this file verbatim into Client/src/types/contract.ts
 * whenever it changes (polyrepo type-sync rule — see architecture.md §2.2).
 * Keep this file free of server-only imports so it copies cleanly.
 */

export type Environment = 'PRODUCTION' | 'STAGING' | 'DEVELOPMENT';
export type ServerStatus = 'ONLINE' | 'OFFLINE' | 'UNKNOWN';

/** Server as returned by the API — never includes any password field. */
export interface ServerDTO {
  id: number;
  name: string;
  host: string;
  port: number;
  username: string;
  environment: Environment;
  status: ServerStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateServerInput {
  name: string;
  host: string;
  port?: number;
  username: string;
  password: string;
  environment?: Environment;
}

export type UpdateServerInput = Partial<CreateServerInput>;

export interface MetricsDTO {
  cpu: number; // percent 0-100
  ramUsed: number; // MB
  ramTotal: number; // MB
  diskUsed: number; // GB
  diskTotal: number; // GB
  uptime: string;
}

export interface ExecResult {
  stdout: string;
  stderr: string;
  code: number | null;
}

export interface CommandTemplateDTO {
  id: number;
  name: string;
  command: string;
  category: string;
  serverId: number | null;
  createdAt: string;
}

export interface AiAnalysis {
  issue: string;
  suggestion: string;
  command?: string;
}

/* ---------- File manager ---------- */

export interface FileEntryDTO {
  name: string;
  path: string;
  type: 'dir' | 'file' | 'other';
  size: number;
  mtime: number;
}

export interface DirListing {
  path: string; // resolved absolute path of the listed directory
  entries: FileEntryDTO[];
}

export interface FileContent {
  path: string;
  content: string;
  size: number;
  truncated: boolean;
}

export interface WriteResult {
  path: string;
  backedUpTo: string | null;
  bytesWritten: number;
}

/* ---------- Activity (audit + command history) ---------- */

export interface AuditLogDTO {
  id: number;
  action: string;
  target: string | null;
  detail: string | null;
  createdAt: string;
}

export interface CommandHistoryDTO {
  id: number;
  serverId: number | null;
  command: string;
  exitCode: number | null;
  stdout: string | null;
  stderr: string | null;
  source: string; // exec | template | deploy
  createdAt: string;
}

export type LogType = 'pm2' | 'nginx' | 'system' | 'custom';

/* ---------- Socket.IO event payloads ---------- */

export interface ClientToServerEvents {
  'logs:subscribe': (p: { serverId: number; logType: LogType; path?: string }) => void;
  'logs:unsubscribe': (p: { serverId: number }) => void;
  'terminal:open': (p: { serverId: number }) => void;
  'terminal:input': (p: { serverId: number; data: string }) => void;
  'terminal:resize': (p: { serverId: number; cols: number; rows: number }) => void;
  'terminal:close': (p: { serverId: number }) => void;
  'deploy:start': (p: { serverId: number; branch?: string; dir?: string }) => void;
}

export interface ServerToClientEvents {
  'logs:data': (p: { serverId: number; logType: LogType; line: string }) => void;
  'terminal:output': (p: { serverId: number; data: string }) => void;
  'terminal:closed': (p: { serverId: number }) => void;
  'server:status': (p: { serverId: number; status: ServerStatus; metrics?: MetricsDTO }) => void;
  'deploy:log': (p: { serverId: number; step: string; output: string; done: boolean }) => void;
  'deploy:error': (p: { serverId: number; message: string }) => void;
}
