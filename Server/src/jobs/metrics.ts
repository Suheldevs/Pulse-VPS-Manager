import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { env } from '../config/env';
import { fetchAndStoreStatus } from '../modules/servers/service';
import { evaluateMetrics, notifyStatusChange } from '../modules/notifications/service';

/**
 * Collect metrics for every server whose password is stored. Servers that don't
 * remember their password can't be reached without an interactive session, so the
 * background collector skips them (they're sampled on-demand while the user is
 * connected via the /status endpoint).
 */
export async function collectRememberedServers(): Promise<{ ok: number; failed: number }> {
  const servers = await prisma.server.findMany({
    where: { rememberPassword: true },
    select: { id: true, name: true, status: true },
  });

  let ok = 0;
  let failed = 0;
  // Sequential to avoid opening many SSH connections at once.
  for (const server of servers) {
    try {
      const metrics = await fetchAndStoreStatus(server.id);
      ok++;
      // Notify on recovery + evaluate thresholds / push live metrics.
      if (server.status !== 'ONLINE') await notifyStatusChange(server.id, true);
      await evaluateMetrics(server.id, metrics);
    } catch (err) {
      failed++;
      if (server.status !== 'OFFLINE') await notifyStatusChange(server.id, false);
      logger.warn(`metrics collection failed for ${server.name} (#${server.id})`, err);
    }
  }
  if (servers.length) logger.info(`metrics collected: ${ok} ok, ${failed} failed`);
  return { ok, failed };
}

/** Drop raw samples older than the retention window. */
export async function pruneOldMetrics(): Promise<number> {
  const cutoff = new Date(Date.now() - env.METRICS_RETENTION_DAYS * 24 * 3600 * 1000);
  const { count } = await prisma.serverMetric.deleteMany({
    where: { recordedAt: { lt: cutoff } },
  });
  if (count) logger.info(`pruned ${count} metric samples older than ${env.METRICS_RETENTION_DAYS}d`);
  return count;
}

let timers: NodeJS.Timeout[] = [];

/** Start the in-process scheduler (no-op when METRICS_INTERVAL_SECONDS is 0). */
export function startMetricsScheduler(): void {
  if (env.METRICS_INTERVAL_SECONDS <= 0) {
    logger.info('metrics scheduler disabled (METRICS_INTERVAL_SECONDS=0)');
    return;
  }
  logger.info(`metrics scheduler every ${env.METRICS_INTERVAL_SECONDS}s`);
  timers.push(
    setInterval(() => {
      void collectRememberedServers().catch((err) => logger.error('collection cycle error', err));
    }, env.METRICS_INTERVAL_SECONDS * 1000)
  );
  // Prune once a day.
  timers.push(
    setInterval(() => {
      void pruneOldMetrics().catch((err) => logger.error('prune error', err));
    }, 24 * 3600 * 1000)
  );
}

export function stopMetricsScheduler(): void {
  timers.forEach(clearInterval);
  timers = [];
}
