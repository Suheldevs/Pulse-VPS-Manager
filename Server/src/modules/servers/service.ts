import type { Server } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { encrypt } from '../../utils/crypto';
import { exec } from '../../utils/ssh-pool';
import { METRICS_COMMAND, parseMetrics } from '../../utils/parsers';
import { HttpError } from '../../middleware/errorHandler';
import { recordAudit } from '../../utils/audit';
import type { MetricsDTO, ServerDTO } from '../../types/contract';
import type { CreateServerBody, UpdateServerBody } from './schema';

/** Strip secret fields before returning a server to clients. */
export function toDTO(server: Server): ServerDTO {
  return {
    id: server.id,
    name: server.name,
    host: server.host,
    port: server.port,
    username: server.username,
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
  const { password, ...rest } = input;
  const row = await prisma.server.create({
    data: { ...rest, encryptedPassword: encrypt(password) },
  });
  recordAudit('SERVER_CREATE', `server:${row.id}`, row.name);
  return toDTO(row);
}

export async function updateServer(id: number, input: UpdateServerBody): Promise<ServerDTO> {
  const existing = await prisma.server.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, `Server ${id} not found`);

  const { password, ...rest } = input;
  const row = await prisma.server.update({
    where: { id },
    data: {
      ...rest,
      ...(password ? { encryptedPassword: encrypt(password) } : {}),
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
    const metrics = parseMetrics(stdout);
    await prisma.serverMetric.create({ data: { serverId: id, ...metrics } });
    await prisma.server.update({ where: { id }, data: { status: 'ONLINE' } });
    return metrics;
  } catch (err) {
    await prisma.server.update({ where: { id }, data: { status: 'OFFLINE' } });
    throw err;
  }
}
