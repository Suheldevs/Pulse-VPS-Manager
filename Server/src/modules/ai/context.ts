import { prisma } from '../../config/prisma';
import { aiEnabled } from '../../utils/gemini';
import { searchKnowledge } from '../knowledge/service';
import { logger } from '../../config/logger';

/**
 * Assemble a compact, bounded context block for the AI: structured inventory facts
 * + latest metrics + the most relevant config/log snippets (RAG) for the question.
 * Everything here is read from stored data — no SSH — so it's fast and works even
 * for servers whose password isn't remembered.
 */
export async function buildServerContext(serverId: number, question: string): Promise<string> {
  const [server, system, domains, services, mounts, latestMetric, packageCount] = await Promise.all([
    prisma.server.findUnique({ where: { id: serverId } }),
    prisma.systemInfo.findUnique({ where: { serverId } }),
    prisma.webDomain.findMany({ where: { serverId }, orderBy: { domain: 'asc' }, take: 30 }),
    prisma.service.findMany({ where: { serverId }, take: 40 }),
    prisma.diskMount.findMany({ where: { serverId } }),
    prisma.serverMetric.findFirst({ where: { serverId }, orderBy: { recordedAt: 'desc' } }),
    prisma.package.count({ where: { serverId } }),
  ]);

  if (!server) return '';

  const lines: string[] = [];
  lines.push(`# Server: ${server.name} (${server.host}:${server.port}, ${server.environment})`);

  if (system) {
    lines.push(
      `## System`,
      `OS: ${system.os ?? '?'} | Kernel: ${system.kernel ?? '?'} | Arch: ${system.arch ?? '?'}`,
      `CPU: ${system.cpuModel ?? '?'} x${system.cpuCores ?? '?'} | RAM: ${system.ramTotalMb ?? '?'}MB | Hostname: ${system.hostname ?? '?'}`
    );
  }

  if (latestMetric) {
    lines.push(
      `## Latest metrics (${latestMetric.recordedAt.toISOString()})`,
      `CPU ${latestMetric.cpu}% | Load ${latestMetric.load1}/${latestMetric.load5}/${latestMetric.load15} | RAM ${latestMetric.ramUsed}/${latestMetric.ramTotal}MB | Swap ${latestMetric.swapUsed}/${latestMetric.swapTotal}MB | Disk ${latestMetric.diskUsed}/${latestMetric.diskTotal}GB | Net ↓${latestMetric.netRxKbps} ↑${latestMetric.netTxKbps} KB/s | Procs ${latestMetric.processCount}`
    );
  }

  if (mounts.length) {
    lines.push(`## Disks`);
    for (const m of mounts) lines.push(`${m.mountPoint} (${m.fsType ?? '?'}): ${m.usedGb ?? '?'}/${m.totalGb ?? '?'}GB`);
  }

  if (domains.length) {
    lines.push(`## Web domains`);
    for (const d of domains) {
      const ssl = d.sslExpiry ? `, SSL exp ${d.sslExpiry.toISOString().slice(0, 10)}` : '';
      const target = d.proxyTarget ? ` -> ${d.proxyTarget}` : d.root ? ` (root ${d.root})` : '';
      lines.push(`${d.domain}:${d.port ?? '?'}${target}${ssl}`);
    }
  }

  if (services.length) {
    const running = services.filter((s) => !s.status || /running|online/i.test(s.status));
    lines.push(`## Services (${running.length}/${services.length} running)`);
    for (const s of services.slice(0, 25)) {
      lines.push(`${s.name} [${s.type}]${s.status ? ` ${s.status}` : ''}${s.port ? ` :${s.port}` : ''}${s.enabledAtBoot ? ' (boot)' : ''}`);
    }
  }

  lines.push(`## Packages: ${packageCount} installed`);

  // RAG: most relevant config/log snippets for this question.
  if (aiEnabled()) {
    try {
      const hits = await searchKnowledge(serverId, question, 5);
      if (hits.length) {
        lines.push(`## Relevant config/log snippets`);
        for (const h of hits) {
          lines.push(`--- ${h.path} (relevance ${h.score.toFixed(2)}) ---`, h.text.slice(0, 1200));
        }
      }
    } catch (err) {
      logger.warn(`knowledge retrieval failed for server ${serverId}`, err);
    }
  }

  return lines.join('\n');
}
