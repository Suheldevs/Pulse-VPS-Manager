import { prisma } from '../../config/prisma';
import { HttpError } from '../../middleware/errorHandler';
import { exec } from '../../utils/ssh-pool';
import { INVENTORY_COMMAND, parseInventory } from '../../utils/inventory';
import { recordAudit } from '../../utils/audit';
import { logger } from '../../config/logger';
import type {
  CollectionRunDTO,
  InventoryDTO,
  PackageDTO,
} from '../../types/contract';

/**
 * SSH in, gather a full inventory, and replace the stored snapshot for this server.
 * `password` is forwarded for servers whose password isn't remembered (live refresh).
 */
export async function collectInventory(serverId: number, password?: string): Promise<void> {
  const run = await prisma.collectionRun.create({
    data: { serverId, kind: 'inventory', status: 'ok' },
  });
  try {
    const { stdout } = await exec(serverId, INVENTORY_COMMAND, password);
    const snap = parseInventory(stdout);

    // Guard against a failed/empty parse wiping good data: a real host always has
    // at least an OS string or some mounts/packages.
    const empty =
      !snap.system.os &&
      !snap.system.hostname &&
      snap.mounts.length === 0 &&
      snap.services.length === 0 &&
      snap.packages.length === 0;
    if (empty) throw new Error('Inventory collection returned no data (SSH/parse failure)');

    // Replace strategy: a snapshot is a full picture, so wipe + reinsert per table.
    await prisma.$transaction([
      prisma.systemInfo.upsert({
        where: { serverId },
        create: { serverId, ...snap.system },
        update: { ...snap.system, collectedAt: new Date() },
      }),
      prisma.webDomain.deleteMany({ where: { serverId } }),
      prisma.service.deleteMany({ where: { serverId } }),
      prisma.package.deleteMany({ where: { serverId } }),
      prisma.cronJob.deleteMany({ where: { serverId } }),
      prisma.diskMount.deleteMany({ where: { serverId } }),
      prisma.webDomain.createMany({ data: snap.domains.map((d) => ({ serverId, ...d })) }),
      prisma.service.createMany({ data: snap.services.map((s) => ({ serverId, ...s })) }),
      prisma.package.createMany({ data: snap.packages.map((p) => ({ serverId, ...p })) }),
      prisma.cronJob.createMany({ data: snap.cronJobs.map((c) => ({ serverId, ...c })) }),
      prisma.diskMount.createMany({ data: snap.mounts.map((m) => ({ serverId, ...m })) }),
    ]);

    await prisma.collectionRun.update({
      where: { id: run.id },
      data: { finishedAt: new Date() },
    });
    recordAudit('INVENTORY_COLLECT', `server:${serverId}`, snap.system.hostname ?? undefined);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    await prisma.collectionRun.update({
      where: { id: run.id },
      data: { status: 'error', detail, finishedAt: new Date() },
    });
    logger.warn(`inventory collection failed for server ${serverId}`, detail);
    throw err;
  }
}

export async function getInventory(serverId: number): Promise<InventoryDTO> {
  const server = await prisma.server.findUnique({ where: { id: serverId } });
  if (!server) throw new HttpError(404, `Server ${serverId} not found`);

  const [system, domains, services, cronJobs, mounts, packageCount, lastRun] = await Promise.all([
    prisma.systemInfo.findUnique({ where: { serverId } }),
    prisma.webDomain.findMany({ where: { serverId }, orderBy: { domain: 'asc' } }),
    prisma.service.findMany({ where: { serverId }, orderBy: { name: 'asc' } }),
    prisma.cronJob.findMany({ where: { serverId } }),
    prisma.diskMount.findMany({ where: { serverId }, orderBy: { mountPoint: 'asc' } }),
    prisma.package.count({ where: { serverId } }),
    prisma.collectionRun.findFirst({
      where: { serverId, kind: 'inventory' },
      orderBy: { startedAt: 'desc' },
    }),
  ]);

  const runDTO: CollectionRunDTO | null = lastRun
    ? {
        kind: lastRun.kind,
        status: lastRun.status,
        detail: lastRun.detail,
        finishedAt: lastRun.finishedAt?.toISOString() ?? null,
      }
    : null;

  return {
    system: system
      ? {
          hostname: system.hostname,
          os: system.os,
          kernel: system.kernel,
          arch: system.arch,
          cpuModel: system.cpuModel,
          cpuCores: system.cpuCores,
          ramTotalMb: system.ramTotalMb,
          collectedAt: system.collectedAt.toISOString(),
        }
      : null,
    domains: domains.map((d) => ({
      id: d.id,
      domain: d.domain,
      port: d.port,
      root: d.root,
      proxyTarget: d.proxyTarget,
      sslIssuer: d.sslIssuer,
      sslExpiry: d.sslExpiry?.toISOString() ?? null,
      configPath: d.configPath,
    })),
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type,
      status: s.status,
      enabledAtBoot: s.enabledAtBoot,
      port: s.port,
    })),
    cronJobs: cronJobs.map((c) => ({
      id: c.id,
      owner: c.owner,
      schedule: c.schedule,
      command: c.command,
    })),
    mounts: mounts.map((m) => ({
      id: m.id,
      mountPoint: m.mountPoint,
      fsType: m.fsType,
      totalGb: m.totalGb,
      usedGb: m.usedGb,
    })),
    packageCount,
    collectedAt: system?.collectedAt.toISOString() ?? null,
    lastRun: runDTO,
  };
}

export async function searchPackages(serverId: number, q?: string): Promise<PackageDTO[]> {
  const rows = await prisma.package.findMany({
    where: { serverId, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}) },
    orderBy: { name: 'asc' },
    take: 200,
  });
  return rows.map((p) => ({ id: p.id, name: p.name, version: p.version }));
}
