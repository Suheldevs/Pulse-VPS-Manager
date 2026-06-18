import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { sendPush } from '../../utils/fcm';
import type { MetricsDTO, SubscriptionDTO } from '../../types/contract';

const DEFAULTS = {
  enabled: true,
  liveMetrics: false,
  notifyStatus: true,
  notifyThreshold: true,
  notifyDeploy: true,
  cpuThreshold: 90,
  ramThreshold: 90,
  diskThreshold: 90,
};

// In-memory de-bounce/throttle state (per process).
const lastLiveAt = new Map<number, number>(); // serverId -> ms
const alerting = new Map<string, boolean>(); // `${serverId}:${metric}` -> currently alerting

export async function registerDevice(userId: number, token: string, platform: string): Promise<void> {
  await prisma.deviceToken.upsert({
    where: { token },
    create: { userId, token, platform },
    update: { userId, platform },
  });
}

export async function unregisterDevice(token: string): Promise<void> {
  await prisma.deviceToken.deleteMany({ where: { token } });
}

function toDTO(s: {
  serverId: number;
  enabled: boolean;
  liveMetrics: boolean;
  notifyStatus: boolean;
  notifyThreshold: boolean;
  notifyDeploy: boolean;
  cpuThreshold: number;
  ramThreshold: number;
  diskThreshold: number;
}): SubscriptionDTO {
  return {
    serverId: s.serverId,
    enabled: s.enabled,
    liveMetrics: s.liveMetrics,
    notifyStatus: s.notifyStatus,
    notifyThreshold: s.notifyThreshold,
    notifyDeploy: s.notifyDeploy,
    cpuThreshold: s.cpuThreshold,
    ramThreshold: s.ramThreshold,
    diskThreshold: s.diskThreshold,
  };
}

export async function getSubscription(userId: number, serverId: number): Promise<SubscriptionDTO> {
  const sub = await prisma.serverSubscription.findUnique({
    where: { userId_serverId: { userId, serverId } },
  });
  return toDTO(sub ?? { serverId, ...DEFAULTS });
}

export async function setSubscription(
  userId: number,
  serverId: number,
  prefs: Partial<typeof DEFAULTS>
): Promise<SubscriptionDTO> {
  const sub = await prisma.serverSubscription.upsert({
    where: { userId_serverId: { userId, serverId } },
    create: { userId, serverId, ...DEFAULTS, ...prefs },
    update: prefs,
  });
  return toDTO(sub);
}

/** Device tokens of users subscribed to a server for a given event toggle. */
async function tokensFor(
  serverId: number,
  toggle: 'notifyStatus' | 'notifyThreshold' | 'notifyDeploy' | 'liveMetrics'
): Promise<string[]> {
  const subs = await prisma.serverSubscription.findMany({
    where: { serverId, enabled: true, [toggle]: true },
    include: { user: { include: { deviceTokens: true } } },
  });
  return subs.flatMap((s) => s.user.deviceTokens.map((d) => d.token));
}

async function serverName(serverId: number): Promise<string> {
  const s = await prisma.server.findUnique({ where: { id: serverId }, select: { name: true } });
  return s?.name ?? `Server ${serverId}`;
}

export async function notifyStatusChange(serverId: number, online: boolean): Promise<void> {
  const tokens = await tokensFor(serverId, 'notifyStatus');
  if (!tokens.length) return;
  const name = await serverName(serverId);
  await sendPush(tokens, {
    title: online ? `✅ ${name} is online` : `🔴 ${name} is offline`,
    body: online ? 'The server is reachable again.' : 'The server stopped responding.',
    channelId: 'alerts',
    data: { type: 'status', serverId: String(serverId), online: String(online) },
  });
}

export async function notifyDeploy(serverId: number, ok: boolean, detail: string): Promise<void> {
  const tokens = await tokensFor(serverId, 'notifyDeploy');
  if (!tokens.length) return;
  const name = await serverName(serverId);
  await sendPush(tokens, {
    title: ok ? `🚀 Deploy succeeded · ${name}` : `❌ Deploy failed · ${name}`,
    body: detail.slice(0, 240),
    channelId: 'alerts',
    data: { type: 'deploy', serverId: String(serverId), ok: String(ok) },
  });
}

/** Threshold alerts (debounced) + the live-metric data push (throttled). */
export async function evaluateMetrics(serverId: number, m: MetricsDTO): Promise<void> {
  const ramPct = m.ramTotal > 0 ? (m.ramUsed / m.ramTotal) * 100 : 0;
  const diskPct = m.diskTotal > 0 ? (m.diskUsed / m.diskTotal) * 100 : 0;

  const checks: { metric: 'cpu' | 'ram' | 'disk'; value: number; field: keyof typeof DEFAULTS }[] = [
    { metric: 'cpu', value: m.cpu, field: 'cpuThreshold' },
    { metric: 'ram', value: ramPct, field: 'ramThreshold' },
    { metric: 'disk', value: diskPct, field: 'diskThreshold' },
  ];

  const thresholdSubs = await prisma.serverSubscription.findMany({
    where: { serverId, enabled: true, notifyThreshold: true },
    include: { user: { include: { deviceTokens: true } } },
  });

  for (const { metric, value, field } of checks) {
    const key = `${serverId}:${metric}`;
    const crossed = thresholdSubs.filter((s) => value >= (s[field] as number));
    const tokens = crossed.flatMap((s) => s.user.deviceTokens.map((d) => d.token));

    if (tokens.length && !alerting.get(key)) {
      alerting.set(key, true);
      const name = await serverName(serverId);
      await sendPush(tokens, {
        title: `⚠️ High ${metric.toUpperCase()} · ${name}`,
        body: `${metric.toUpperCase()} at ${Math.round(value)}%`,
        channelId: 'alerts',
        data: { type: 'threshold', serverId: String(serverId), metric, value: String(Math.round(value)) },
      });
    } else if (!tokens.length) {
      alerting.set(key, false);
    }
  }

  // Live-metric ongoing notification (data-only, throttled).
  const liveTokens = await tokensFor(serverId, 'liveMetrics');
  if (liveTokens.length) {
    const now = Date.now();
    const last = lastLiveAt.get(serverId) ?? 0;
    if (now - last >= env.LIVE_NOTIFY_INTERVAL_SECONDS * 1000) {
      lastLiveAt.set(serverId, now);
      await sendPush(liveTokens, {
        ongoing: true,
        channelId: 'live-metrics',
        data: {
          type: 'live',
          serverId: String(serverId),
          name: await serverName(serverId),
          cpu: String(m.cpu),
          ramUsed: String(m.ramUsed),
          ramTotal: String(m.ramTotal),
          diskUsed: String(m.diskUsed),
          diskTotal: String(m.diskTotal),
          load1: String(m.load1),
          netRxKbps: String(m.netRxKbps),
          netTxKbps: String(m.netTxKbps),
        },
      });
    }
  }
}
