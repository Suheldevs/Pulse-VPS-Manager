import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { env } from '../config/env';
import { aiEnabled } from '../utils/gemini';
import { collectInventory } from '../modules/inventory/service';
import { collectKnowledge } from '../modules/knowledge/service';

/**
 * Refresh inventory (and, when AI is configured, the knowledge base) for every
 * server whose password is stored. Non-remembered servers are refreshed on-demand
 * from the app (live refresh button) instead.
 */
export async function collectInventoryForRemembered(): Promise<{ ok: number; failed: number }> {
  const servers = await prisma.server.findMany({
    where: { rememberPassword: true },
    select: { id: true, name: true },
  });

  let ok = 0;
  let failed = 0;
  for (const server of servers) {
    try {
      await collectInventory(server.id);
      if (aiEnabled()) await collectKnowledge(server.id);
      ok++;
    } catch (err) {
      failed++;
      logger.warn(`inventory collection failed for ${server.name} (#${server.id})`, err);
    }
  }
  if (servers.length) logger.info(`inventory collected: ${ok} ok, ${failed} failed`);
  return { ok, failed };
}

let timer: NodeJS.Timeout | null = null;

export function startInventoryScheduler(): void {
  if (env.INVENTORY_INTERVAL_SECONDS <= 0) {
    logger.info('inventory scheduler disabled (INVENTORY_INTERVAL_SECONDS=0)');
    return;
  }
  logger.info(`inventory scheduler every ${env.INVENTORY_INTERVAL_SECONDS}s`);
  timer = setInterval(() => {
    void collectInventoryForRemembered().catch((err) => logger.error('inventory cycle error', err));
  }, env.INVENTORY_INTERVAL_SECONDS * 1000);
}

export function stopInventoryScheduler(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
