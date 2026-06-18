import type { Server } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { encrypt } from '../../utils/crypto';
import { exec } from '../../utils/ssh-pool';
import { METRICS_COMMAND, parseMetrics } from '../../utils/parsers';
import { netRates, toMetricRow, toMetricsDTO } from '../../utils/metrics';
import { HttpError } from '../../middleware/errorHandler';
import { recordAudit } from '../../utils/audit';
import type { MetricPoint, MetricsDTO, MetricsHistory, MetricsRange } from '../../types/contract';
import type { ServerDTO } from '../../types/contract';
import type { CreateServerBody, UpdateServerBody } from './schema';

/** Strip secret fields before returning a server to clients. */
export function toDTO(server: Server): ServerDTO {
  return {
    id: server.id,
    name: server.name,
    host: server.host,
    port: server.port,
    username: server.username,
    rememberPassword: server.rememberPassword,
    environment: server.environment,
    status: server.status,
    createdAt: server.createdAt.toISOString(),
    updatedAt: server.updatedAt.toISOString(),
  };
}

export async function listServers(): Promise<ServerDTO[]> {
  const rows = await prisma.server.findMany({ orderBy: { createdAt: 'desc' } });
  return rows.map(toDTO);
}

export async function getServer(id: number): Promise<ServerDTO> {
  const row = await prisma.server.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, `Server ${id} not found`);
  return toDTO(row);
}

export async function createServer(input: CreateServerBody): Promise<ServerDTO> {
  const { password, rememberPassword = true, ...rest } = input;
  const row = await prisma.server.create({
    data: {
      ...rest,
      rememberPassword,
      // Only persist the password when the user chose to remember it.
      encryptedPassword: rememberPassword ? encrypt(password) : null,
    },
  });
  recordAudit('SERVER_CREATE', `server:${row.id}`, row.name);
  return toDTO(row);
}

export async function updateServer(id: number, input: UpdateServerBody): Promise<ServerDTO> {
  const existing = await prisma.server.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, `Server ${id} not found`);

  const { password, rememberPassword, ...rest } = input;
  // Resolve the effective "remember" choice (unchanged when omitted).
  const remember = rememberPassword ?? existing.rememberPassword;

  const passwordData: { encryptedPassword?: string | null } = {};
  if (!remember) {
    // Not remembering → never keep a stored password.
    passwordData.encryptedPassword = null;
  } else if (password) {
    passwordData.encryptedPassword = encrypt(password);
  }

  const row = await prisma.server.update({
    where: { id },
    data: {
      ...rest,
      ...(rememberPassword !== undefined ? { rememberPassword } : {}),
      ...passwordData,
    },
  });
  recordAudit('SERVER_UPDATE', `server:${id}`, row.name);
  return toDTO(row);
}

export async function deleteServer(id: number): Promise<void> {
  const existing = await prisma.server.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, `Server ${id} not found`);
  await prisma.server.delete({ where: { id } }); // metrics cascade via schema
  recordAudit('SERVER_DELETE', `server:${id}`, existing.name);
}

/** SSH into the server, collect metrics, persist a snapshot, update status. */
export async function fetchAndStoreStatus(id: number): Promise<MetricsDTO> {
  await getServer(id); // 404 if missing
  try {
    const { stdout } = await exec(id, METRICS_COMMAND);
    const parsed = parseMetrics(stdout);
    // Derive network throughput from the previous sample.
    const prev = await prisma.serverMetric.findFirst({
      where: { serverId: id },
      orderBy: { recordedAt: 'desc' },
      select: { netRxBytes: true, netTxBytes: true, recordedAt: true },
    });
    const rates = netRates(parsed, prev);
    await prisma.serverMetric.create({ data: toMetricRow(id, parsed, rates) });
    await prisma.server.update({ where: { id }, data: { status: 'ONLINE' } });
    return toMetricsDTO(parsed, rates);
  } catch (err) {
    await prisma.server.update({ where: { id }, data: { status: 'OFFLINE' } });
    throw err;
  }
}

const RANGE_CONFIG: Record<MetricsRange, { seconds: number; bucketSeconds: number }> = {
  '1h': { seconds: 3600, bucketSeconds: 60 },
  '6h': { seconds: 6 * 3600, bucketSeconds: 300 },
  '24h': { seconds: 24 * 3600, bucketSeconds: 900 },
  '7d': { seconds: 7 * 24 * 3600, bucketSeconds: 3600 },
};

interface RawPoint {
  bucket: Date;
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

/** Time-bucketed (downsampled) metrics history for graphs. */
export async function getMetricsHistory(id: number, range: MetricsRange): Promise<MetricsHistory> {
  await getServer(id); // 404 if missing
  const { seconds, bucketSeconds } = RANGE_CONFIG[range];
  const since = new Date(Date.now() - seconds * 1000);

  // Downsample on read: floor each row's timestamp to a bucket, average per bucket.
  const rows = await prisma.$queryRaw<RawPoint[]>`
    SELECT
      to_timestamp(floor(extract(epoch from "recordedAt") / ${bucketSeconds}) * ${bucketSeconds}) AS bucket,
      avg("cpu")::float8       AS cpu,
      avg("ramUsed")::float8   AS "ramUsed",
      avg("ramTotal")::float8  AS "ramTotal",
      avg("diskUsed")::float8  AS "diskUsed",
      avg("diskTotal")::float8 AS "diskTotal",
      avg("load1")::float8     AS load1,
      avg("swapUsed")::float8  AS "swapUsed",
      avg("netRxKbps")::float8 AS "netRxKbps",
      avg("netTxKbps")::float8 AS "netTxKbps"
    FROM "ServerMetric"
    WHERE "serverId" = ${id} AND "recordedAt" >= ${since}
    GROUP BY bucket
    ORDER BY bucket ASC
  `;

  const round = (n: number) => Number(Number(n).toFixed(2));
  const points: MetricPoint[] = rows.map((r) => ({
    t: r.bucket.toISOString(),
    cpu: round(r.cpu),
    ramUsed: round(r.ramUsed),
    ramTotal: round(r.ramTotal),
    diskUsed: round(r.diskUsed),
    diskTotal: round(r.diskTotal),
    load1: round(r.load1),
    swapUsed: round(r.swapUsed),
    netRxKbps: round(r.netRxKbps),
    netTxKbps: round(r.netTxKbps),
  }));

  return { range, points };
}
