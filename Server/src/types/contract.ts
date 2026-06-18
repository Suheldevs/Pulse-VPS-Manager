/**
 * Shared API/socket contract types.
 *
 * SOURCE OF TRUTH. Copy this file verbatim into Client/src/types/contract.ts
 * whenever it changes (polyrepo type-sync rule — see architecture.md §2.2).
 * Keep this file free of server-only imports so it copies cleanly.
 */

export type Environment = 'PRODUCTION' | 'STAGING' | 'DEVELOPMENT';
export type ServerStatus = 'ONLINE' | 'OFFLINE' | 'UNKNOWN';

/* ---------- Auth ---------- */

export type Role = 'OWNER' | 'MEMBER';

export interface UserDTO {
  id: number;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: UserDTO;
}

/* ---------- Notifications ---------- */

export interface SubscriptionDTO {
  serverId: number;
  enabled: boolean;
  liveMetrics: boolean;
  notifyStatus: boolean;
  notifyThreshold: boolean;
  notifyDeploy: boolean;
  cpuThreshold: number;
  ramThreshold: number;
  diskThreshold: number;
}

/** Server as returned by the API — never includes any password field. */
export interface ServerDTO {
  id: number;
  name: string;
  host: string;
  port: number;
  username: string;
  /** Whether the password is stored server-side; if false the client must supply it per session. */
  rememberPassword: boolean;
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
  rememberPassword?: boolean;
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
  load1: number;
  load5: number;
  load15: number;
  swapUsed: number; // MB
  swapTotal: number; // MB
  processCount: number;
  netRxKbps: number; // KB/s
  netTxKbps: number; // KB/s
}

export type MetricsRange = '1h' | '6h' | '24h' | '7d';

/** One downsampled point in a metrics history series. */
export interface MetricPoint {
  t: string; // ISO timestamp of the bucket
  cpu: number;
  ramUsed: number;
  ramTotal: number;
  diskUsed: number;
  diskTotal: number;
  load1: number;
  swapUsed: number;
  netRxKbps: number;
  netTxKbps: number;
}

export interface MetricsHistory {
  range: MetricsRange;
  points: MetricPoint[];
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

export type CommandRisk = 'safe' | 'caution' | 'danger';

/** A runnable command the AI suggests, with server-classified risk. */
export interface AiCommand {
  cmd: string;
  description: string;
  risk: CommandRisk;
}

export interface AiAnalysis {
  issue: string;
  suggestion: string;
  command?: string;
  risk?: CommandRisk; // set when a command is present
}

/** Structured chat reply: prose + up to 2 actionable commands. */
export interface ChatReply {
  reply: string;
  commands: AiCommand[];
}

/* ---------- AI chat memory ---------- */

export interface ChatMessageDTO {
  id: number;
  role: 'user' | 'ai';
  content: string;
  createdAt: string;
}

/* ---------- Inventory (Phase 2) ---------- */

export interface SystemInfoDTO {
  hostname: string | null;
  os: string | null;
  kernel: string | null;
  arch: string | null;
  cpuModel: string | null;
  cpuCores: number | null;
  ramTotalMb: number | null;
  collectedAt: string;
}

export interface WebDomainDTO {
  id: number;
  domain: string;
  port: number | null;
  root: string | null;
  proxyTarget: string | null;
  sslIssuer: string | null;
  sslExpiry: string | null;
  configPath: string | null;
}

export interface ServiceDTO {
  id: number;
  name: string;
  type: string; // systemd | pm2 | port
  status: string | null;
  enabledAtBoot: boolean;
  port: number | null;
}

export interface CronJobDTO {
  id: number;
  owner: string | null;
  schedule: string | null;
  command: string;
}

export interface DiskMountDTO {
  id: number;
  mountPoint: string;
  fsType: string | null;
  totalGb: number | null;
  usedGb: number | null;
}

export interface PackageDTO {
  id: number;
  name: string;
  version: string | null;
}

export interface CollectionRunDTO {
  kind: string;
  status: string;
  detail: string | null;
  finishedAt: string | null;
}

export interface InventoryDTO {
  system: SystemInfoDTO | null;
  domains: WebDomainDTO[];
  services: ServiceDTO[];
  cronJobs: CronJobDTO[];
  mounts: DiskMountDTO[];
  packageCount: number;
  collectedAt: string | null;
  lastRun: CollectionRunDTO | null;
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
  'logs:subscribe': (p: { serverId: number; logType: LogType; path?: string; password?: string }) => void;
  'logs:unsubscribe': (p: { serverId: number }) => void;
  'terminal:open': (p: { serverId: number; password?: string }) => void;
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
